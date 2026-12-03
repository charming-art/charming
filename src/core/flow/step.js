import {measuring} from "../textWidth.js";
import {own} from "../node.js";

// A step of a flow: what a builder records, such as the transform of flow.transform, to run once
// when it's needed. The steps of a flow's context are queued in the order they're built and run in
// that order, so that each sees the effects of the ones before it, as when flows ran as they were
// built, such as a renderer resized by cm.plane before a chart nested in it reads its size. While a
// step runs, or while the flow renders, the steps built then run right away, such as the flows that
// an axis builds as it draws. A step keeps what it runs, so that it may run again.
//
// As a step built with the flow runs, it records what it reads: the signals, such as n.value, and
// the steps whose values it needs, such as its parent's rows. When a signal changes, the steps that
// read it and the steps that needed theirs are dirty, and run again when they're needed next, so
// that a flow drawn again computes only what changed. The steps built as another runs are part of
// what it computes: what they read is its own, and they're built anew as it runs again; those
// built under a node whose steps are their own, such as under a mark's outlet, record what they read
// themselves, and run again when it changes, as they're needed.
export function step(context, run, parent) {
  const s = {context, run, state: "pending", value: undefined, queued: false, tracked: false, dirty: false};
  if (context.depth > 0) {
    if (parent && own(parent)) s.tracked = true;
    return (runStep(s), s);
  }
  // Building a flow after it's drawn starts anew, as when an animation draws each frame.
  if (context.rendered) reset(context);
  s.tracked = true;
  context.steps.push(s);
  context.queue.push(s);
  s.queued = true;
  return s;
}

// A step that runs only when it's needed, rather than in the order it was built, even as another
// runs, such as where the shapes appended to a mark go, which expands the mark: one never needed,
// such as of a mark nothing is appended to, never runs. It records what it reads itself, even if
// it's built as another runs, such as for a mark appended as another mark expands.
export function lazy(context, run) {
  const s = {context, run, state: "pending", value: undefined, queued: false, tracked: true, dirty: false, lazy: true};
  if (context.depth > 0) return s;
  if (context.rendered) reset(context);
  context.steps.push(s);
  return s;
}

// Registers a function that undoes what the step running, or the expansion, registered elsewhere,
// such as a report to a parent: it's called before it runs again, and when its flow is dropped.
export function cleanup(fn) {
  if (current) (current.cleanups ??= []).push(fn);
}

function runCleanups(entry) {
  const cleanups = entry.cleanups;
  if (!cleanups) return;
  entry.cleanups = null;
  for (const fn of cleanups) fn();
}

// Registers a callback that settles the tree before it's drawn, such as a parent laid out by what
// the charts nested in it need: it's called once the tree is built and its composites expanded,
// and returns true if it changed what the tree reads, which is then built again before it's drawn.
// It's dropped with the step running, or the expansion, that registered it.
export function settle(context, fn) {
  context.settling.add(fn);
  cleanup(() => context.settling.delete(fn));
}

// Records that the step running needs an entry, such as the expansion of a mark, so that it runs
// again when the entry is redone.
export function depend(entry) {
  if (!current || current === entry) return;
  (current.inputs ??= new Set()).add(entry);
  (entry.dependents ??= new Set()).add(current);
}

// A step already run, with its value, such as the root of a flow.
export function done(value) {
  return {context: null, run: null, state: "done", value, queued: false, tracked: false, dirty: false};
}

// The state of a flow whose rows are known as it's built, such as the root's.
export function concrete(groups) {
  return done({groups, values: null, branches: null});
}

// The step running, which records what it reads.
let current = null;

// The value of a step: the steps queued before it run first, in order, and a step whose reads
// changed runs again. An error is thrown again by the steps that depend on the one that threw it.
export function force(s) {
  const {context} = s;
  if (current && current !== s && s.run) {
    (current.inputs ??= new Set()).add(s);
    (s.dependents ??= new Set()).add(current);
  }
  if (s.dirty) {
    s.dirty = false;
    try {
      runStep(s);
    } catch (error) {
      s.dirty = true;
      throw error;
    }
  }
  if (s.state === "pending" && s.lazy) runStep(s);
  while (s.state === "pending") {
    // Only the steps queued before it run; one that isn't queued has no place in the order.
    if (!s.queued) throw new Error("A step of the flow was never queued.");
    runStep(shift(context));
  }
  if (s.state === "running") throw new Error("A step of the flow depends on itself.");
  if (s.state === "failed") throw s.value;
  return s.value;
}

// Runs every step queued in a context, such as before a render.
export function flush(context) {
  while (context.queue.length) runStep(shift(context));
}

// Runs again, in the order they were built, the steps of a context whose reads changed.
export function replay(context) {
  for (const s of context.steps) if (s.dirty) force(s);
}

// Drops the steps queued in a context, failed with an error, such as when a render throws, so that
// reading one of them throws it again rather than running the steps queued since.
export function discard(context, error) {
  for (const s of context.queue) Object.assign(s, {state: "failed", value: error, queued: false});
  context.queue.length = 0;
}

// Drops what a context has built, such as before a flow is built anew: its tree, its steps, and what
// they read, so that the signals they read no longer draw it.
export function reset(context) {
  for (const s of context.steps) unlink(s);
  unlink(context.expansion);
  release(context.root._children);
  // The callbacks registered to settle it go with it, even those that no step or expansion held.
  context.settling.clear();
  context.steps.length = 0;
  context.queue.length = 0;
  context.root._children = [];
  context.rendered = false;
  context.stale = false;
}

// Runs fn as an entry, a step or an expansion, recording what it reads afresh, such as the expansion
// of a flow's composite shapes, which is redone whenever the flow is drawn, so that a signal read by
// an axis draws the flow again. Once it succeeds, what it no longer reads is forgotten; if it throws,
// what it read before is kept too, so that the signals that woke it may wake it again, even if it
// threw before reading them.
export function tracking(entry, fn) {
  // What it registered when it ran before is undone first, as it registers it again.
  runCleanups(entry);
  const {reads, inputs} = entry;
  entry.reads = null;
  entry.inputs = null;
  const previous = current;
  current = entry;
  try {
    const value = fn();
    if (inputs) for (const input of inputs) if (!entry.inputs?.has(input)) input.dependents?.delete(entry);
    if (reads) for (const [signal, ref] of reads) signal._readers.delete(ref);
    return value;
  } catch (error) {
    if (inputs) for (const input of inputs) (entry.inputs ??= new Set()).add(input);
    if (reads) {
      for (const [signal, ref] of reads) {
        if (entry.reads?.has(signal)) signal._readers.delete(ref);
        else (entry.reads ??= new Map()).set(signal, ref);
      }
    }
    throw error;
  } finally {
    current = previous;
  }
}

// Records that the step running reads a signal. A signal holds its readers weakly, so that a flow no
// longer in use, such as a chart replaced by another, isn't kept, nor drawn again, by the signals it
// read; a flow in use keeps its steps.
export function track(signal) {
  if (!current) return;
  const reads = (current.reads ??= new Map());
  if (reads.has(signal)) return;
  const ref = new WeakRef(current);
  reads.set(signal, ref);
  signal._readers.add(ref);
}

// Marks the readers of a signal that changed dirty, and what needed them, and asks for their flows
// to be drawn again.
export function changed(signal) {
  for (const ref of Array.from(signal._readers)) {
    const reader = ref.deref();
    if (!reader) {
      signal._readers.delete(ref);
      continue;
    }
    dirty(reader);
    // A reader already dirty, such as one that threw as the flow was drawn again, is asked again.
    reader.context.stale = true;
    reader.context.request?.();
  }
}

function dirty(s) {
  if (s.dirty) return;
  s.dirty = true;
  s.context.stale = true;
  if (s.dependents) for (const d of Array.from(s.dependents)) dirty(d);
}

// Forgets what the expansions of the composites among nodes read, and those of the shapes they made,
// and what the steps of their own read, such as of the shapes appended to a mark's outlet, such as
// when they're made again or their flow is dropped, so that the signals they read no longer draw
// it.
export function release(nodes) {
  for (const node of nodes ?? []) {
    if (node._expansion) unlink(node._expansion);
    if (node._state?.tracked) unlink(node._state);
    if (node._appended) unlink(node._appended);
    for (const made of node._made ?? []) release(made);
    release(node._children);
  }
}

// Forgets what a step read, before it runs again or when its flow is dropped.
function unlink(s) {
  runCleanups(s);
  if (s.inputs) for (const input of s.inputs) input.dependents?.delete(s);
  if (s.reads) for (const [signal, ref] of s.reads) signal._readers.delete(ref);
  s.inputs?.clear();
  s.reads?.clear();
}

function shift(context) {
  const s = context.queue.shift();
  s.queued = false;
  return s;
}

// Runs a step. A step built with the flow records its reads afresh; one built as another runs reads
// on behalf of that one. It measures text with the renderer of its flow, if it measures text, such
// as for the margins of a chart, whenever it runs.
function runStep(s) {
  const {context, tracked} = s;
  s.state = "running";
  context.depth++;
  try {
    s.value = measuring(context.renderer, () => (tracked ? tracking(s, s.run) : s.run()));
    s.state = "done";
  } catch (error) {
    s.value = error;
    s.state = "failed";
    throw error;
  } finally {
    context.depth--;
  }
}
