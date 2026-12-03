import {measuring} from "../textWidth.js";
import {Flow} from "./index.js";
import {indexGroup} from "./indices.js";
import {concrete, discard, flush, release, replay, reset, tracking} from "./step.js";
import {animate, play, stopSequence, transitionOptions} from "../transition/index.js";
import {recorder} from "../transition/record.js";
import {withInsets} from "../inset.js";

// The first row of each group of a node, across all its groups: the groups of a child flow, such
// as flow.data((d) => d.children), are numbered across the rows of all the parent's groups.
// The tree is kept from draw to draw while groups change, so they're computed anew for each draw.
let offsetsOf = new WeakMap();

// The shapes marked overlay, such as tips, are drawn over everything the flow draws, after it, under
// the translations of the rows they were drawn in: those deferred as the tree is drawn, and the
// translations of the rows being drawn.
let overlays = null;
const translations = [];

function offsets(node) {
  let O = offsetsOf.get(node);
  if (O) return O;
  O = [0];
  for (const {group} of node._data) O.push(O[O.length - 1] + group.length);
  offsetsOf.set(node, O);
  return O;
}

// The group of a child under row k of a node's group: the row's position across the node's
// groups, or the only group of a shared child.
function childIndex(child, node, index, k) {
  return child._shared ? 0 : offsets(node)[index] + k;
}

// A number for each datum object, so that rows are identified by their data from render to render.
const ids = new WeakMap();
let nextId = 0;

function idOf(datum) {
  if (!ids.has(datum)) ids.set(datum, nextId++);
  return ids.get(datum);
}

// The identity of a row among the rows of its group: its key, else its datum if it's an object,
// else its index.
function rowOf(value, group, index, k) {
  const key = value?.key?.[k];
  if (key !== undefined) return `k${key}`;
  const datum = group?.[k];
  if (datum !== null && typeof datum === "object") return `d${idOf(datum)}`;
  return `i${index}:${k}`;
}

// The path of a node identifies its shape in the flow, and the scope the rows of the parents it's
// drawn under, so that transitions match what each shape draws from one render to the next. With
// keyframes, time is the moment drawn, and pick the only row of a keyframe drawn at that moment.
function renderNode(renderer, node, index, context, path, scope, time, pick) {
  const data = node._data[index];
  const {render, I, value, options, group, context: bound} = data;
  const {builtin, keyframe} = render;
  const children = node._children;
  if (!builtin) {
    // A composite shape draws the shapes it made for the group when the tree was expanded, as
    // children of its own, such as the keyframes it made, which play one moment at a time.
    renderMade(renderer, node, index, context, path, scope, time);
  }
  // A shape is clipped to the clip shape of its context, such as the frame of cm.plane, if its clip
  // option says so, else if the context's does, such as cm.plane({clip: true}), on renderers that
  // clip, with what's appended to it, such as the marks in a cm.g. Composites, such as axes, aren't
  // clipped: the shapes they make are drawn without their context.
  const clipped = builtin && renderer.clip && (options?.clip ?? bound?.clipped);
  // The rows with a missing channel, such as a null position in the data, aren't drawn, nor what's
  // appended under them.
  const J = builtin && render.defined ? render.defined(I, value, options) : I;
  const clip = clipped && bound?.clip ? bound.clip : null;
  if (clip) {
    renderer.save();
    renderer.clip(clip);
  }
  // What's saved is restored even if drawing throws, so that the renderer isn't left inside a group,
  // such as a clip or a translation, for the next draw.
  try {
    if (builtin) {
      renderer.begin?.({path: `${scope}${path}`, scope, index, I: J, value, group});
      // Its rows may clip what they draw to their boxes, by fractions from each side.
      render(withInsets(renderer, J, value), J, value, options, group);
      renderer.end?.();
    }
    // A mark that returned an outlet draws what's appended to it there, with what it made.
    const rows = children.length && !node._outlets ? (pick === undefined ? J : [pick]) : [];
    for (let i = 0; i < rows.length; i++) {
      const k = rows[i];
      // A keyframe isn't a group in space: its rows are moments, which share one scope.
      const translated = value && !keyframe;
      if (translated) {
        const {x: X = [], y: Y = [], rotate: R = []} = value;
        const x = X[k] ?? 0;
        const y = Y[k] ?? 0;
        const r = R[k];
        renderer.save();
        renderer.translate(x, y);
        if (r !== undefined) renderer.rotate(r);
        translations.push([x, y, r]);
      }
      const rowScope = `${scope}${path}[${keyframe ? "k" : rowOf(value, group, index, k)}]`;
      try {
        renderChildren(renderer, children, (child) => childIndex(child, node, index, k), context, path, rowScope, time);
      } finally {
        if (translated) (renderer.restore(), translations.pop());
      }
    }
  } finally {
    if (clip) renderer.restore();
  }
}

// Draws the children of a row. With keyframes, the keyframes among them form a sequence, the rows of
// each in turn, and only the one at the moment of time is drawn, the last one past the end; the
// other children are drawn at every moment. The keyframes share one path, so that what they draw
// matches from moment to moment. The children marked to be drawn in front, such as the tick labels
// of an axis, are drawn after the others, keeping their paths.
function renderChildren(renderer, children, indexOf, context, path, scope, time) {
  const sequence = [];
  if (time) {
    for (let c = 0; c < children.length; c++) {
      const child = children[c];
      const j = indexOf(child);
      const data = child._data?.[j];
      if (!data?.render.keyframe) continue;
      // A keyframe's moments would each need a span of time for the keyframes in it.
      if (time.inside) throw new Error("Keyframes nested in keyframes aren't supported yet.");
      for (const k of data.I) sequence.push({child, j, k, value: data.value});
    }
    if (sequence.length > time.count) time.count = sequence.length;
  }
  const moment = sequence.length ? sequence[Math.min(time.m, sequence.length - 1)] : null;
  // The timing of a scene comes from the sequences that move into it; a sequence holding its last
  // moment doesn't move.
  if (moment && time.m < sequence.length) time.timings.push(timingOf(moment.value, moment.k));
  const order = children.map((_, c) => c);
  order.sort((a, b) => (children[a]._front ? 1 : 0) - (children[b]._front ? 1 : 0));
  for (const c of order) {
    const child = children[c];
    const j = indexOf(child);
    // A node without values for the group, such as the marks of a transform that resolved none,
    // draws nothing.
    if (!child._data?.[j]) continue;
    if (child._overlay && overlays) {
      overlays.push({child, j, path: `${path}/${c}`, scope, time, translations: translations.slice()});
      continue;
    }
    if (time && child._data[j]?.render.keyframe) {
      // Keyframes without rows have no moment to draw.
      if (moment?.child !== child) continue;
      time.inside = true;
      renderNode(renderer, child, j, context, `${path}/k`, scope, time, moment.k);
      time.inside = false;
    } else {
      renderNode(renderer, child, j, context, `${path}/${c}`, scope, time);
    }
  }
}

// Draws the shapes a composite made for a group: those of its flow once, and those nested in its
// rows, such as the chart a mark makes for each row, at each row, all of a row together, like the
// shapes appended to a composite. What's appended to a mark that returned an outlet is drawn with
// them, as if appended to the outlet: once, or at each row if the outlet is nested in its rows.
function renderMade(renderer, node, index, context, path, scope, time) {
  const made = new Set(node._made?.[index]);
  const outlet = node._outlets?.[index];
  const appended = outlet ? node._children : [];
  const once = Array.from(made).filter((child) => child._shared);
  const rows = Array.from(made).filter((child) => !child._shared);
  (outlet?.rows ? rows : once).push(...appended);
  renderChildren(renderer, once, (child) => (made.has(child) ? 0 : outlet.offset), context, `${path}/m`, scope, time);
  if (!rows.length) return;
  const {I, value = {}, group} = node._data[index];
  for (let p = 0; p < I.length; p++) {
    const k = I[p];
    const at = (child) => (made.has(child) ? p : outlet.offset + p);
    const rowScope = `${scope}${path}/m[${rowOf(value, group, index, k)}]`;
    atRow(renderer, value, k, () => renderChildren(renderer, rows, at, context, `${path}/m`, rowScope, time));
  }
}

// Draws at the position of row k of a composite's values, if its rows have positions.
function atRow(renderer, {x: X, y: Y, rotate: R}, k, draw) {
  if (!X && !Y && !R) return draw();
  const [x, y, r] = [X?.[k] ?? 0, Y?.[k] ?? 0, R?.[k]];
  renderer.save();
  renderer.translate(x, y);
  if (r !== undefined) renderer.rotate(r);
  translations.push([x, y, r]);
  try {
    draw();
  } finally {
    renderer.restore();
    translations.pop();
  }
}

// The timing of the transition into a moment, from the options of its keyframe.
function timingOf(value = {}, k) {
  const timing = {};
  for (const name of ["duration", "delay", "ease"]) {
    if (value[name]?.[k] !== undefined) timing[name] = value[name][k];
  }
  return timing;
}

// The timing of a scene, from the timings of the sequences that move into it: the longest duration
// and delay, so that every sequence finishes, and the first ease.
function sceneTiming(timings) {
  const timing = {};
  for (const {duration, delay, ease} of timings) {
    if (duration !== undefined && !(timing.duration >= duration)) timing.duration = duration;
    if (delay !== undefined && !(timing.delay >= delay)) timing.delay = delay;
    if (ease !== undefined && timing.ease === undefined) timing.ease = ease;
  }
  return timing;
}

// Expands the composite shapes of a tree, such as an axis made of ticks and labels: each makes its
// shapes once per group, before anything is drawn, after every step has run, so that it sees what
// the steps wrote, such as the shapes beside it, and drawing only draws. The shapes it makes are kept
// apart from the shapes appended to it, which are drawn for each of its rows, so that a composite
// drawn for several groups draws only the shapes it made for each one; they're made in flows of
// their own, whose steps run as they're built, and are expanded in turn. A composite also receives
// the context of its flow, such as the scales recorded by transforms, and its options as given.
function expand(nodes, context) {
  for (const node of nodes) {
    const data = node._data;
    if (!data) continue;
    if (data.length && !data[0].render.builtin) {
      expandNode(node, context);
      for (const made of node._made) expand(made, context);
    }
    expand(node._children, context);
  }
}

// Expands a composite shape, if it isn't, such as as the tree is drawn, or before, as the shapes
// appended to a mark need where they go. A composite is expanded again only if its rows changed, as
// its step ran again, or what it read as it was expanded changed, such as a signal or the rows of
// another node, which its own entry records; else what it made is kept, such as the axes of a chart
// when a brush moves. A mark may return the flow where what's appended to it goes, its outlet, such
// as the chart it made.
export function expandNode(node, context) {
  const data = node._data;
  const entry = (node._expansion ??= {context, run: null, tracked: true, dirty: false});
  if (node._made && node._expanded === data && !entry.dirty) return;
  // It's dirty again if it throws, so that the next render tries again; a signal changed as it runs
  // makes it dirty, as it's cleared first.
  entry.dirty = false;
  const previous = node._made;
  context.depth++;
  try {
    tracking(entry, () => {
      const children = node._children;
      const outlets = [];
      try {
        node._made = data.map(({render, I, value, options, group, context: bound}, index) => {
          node._children = [];
          node._expanding = index;
          // A composite also receives the data of its group and which group it is, among its
          // node's.
          // Its rows are the indices of the rows of the group.
          const rows = indexGroup(Array.from(I));
          const flow = new Flow(concrete([rows]), rows, node, context);
          const outlet = render(flow, value, {...bound, options, group, index});
          // An outlet is a flow built from the mark's, such as flow.data(data); a mark that returns
          // another, such as the flow of a shape it appended, has none.
          if (render.raw && outlet instanceof Flow && outlet._parent === node) outlets[index] = outlet;
          return node._children;
        });
      } finally {
        node._children = children;
        node._expanding = null;
      }
      node._outlets = outlets.length ? outletsOf(data, outlets) : null;
    });
  } catch (error) {
    entry.dirty = true;
    throw error;
  } finally {
    context.depth--;
  }
  node._expanded = data;
  // The shapes made before are dropped, and what their expansions read with them.
  for (const made of previous ?? []) release(made);
}

// Where what's appended to a mark goes, for each of its groups: the groups of its outlet, numbered
// across the mark's groups, which are those of the outlet's flow, drawn once, or of the mark's rows,
// with data nested in each row, such as a chart for each row.
function outletsOf(data, outlets) {
  let offset = 0;
  return data.map((_, index) => {
    const flow = outlets[index];
    if (!flow) return null;
    const groups = flow._groups;
    const values = flow._values ?? groups.map(() => null);
    const outlet = {flow, offset, groups, values, rows: typeof flow._data === "function"};
    offset += groups.length;
    return outlet;
  });
}

// Calls the callbacks that settle a tree, and says whether any changed what it reads.
function unsettled(context) {
  let changed = false;
  for (const fn of Array.from(context.settling)) if (fn()) changed = true;
  return changed;
}

// Whether a flow has keyframes, which are then animated, from moment to moment.
function hasKeyframe(nodes) {
  for (const node of nodes) {
    if (node._data?.[0]?.render.keyframe || hasKeyframe(node._children)) return true;
    if (node._made?.some(hasKeyframe)) return true;
  }
  return false;
}

export function flow$render() {
  renderContext(this._context, false);
  return this;
}

// Clears what the flow has drawn and built, such as to draw nothing until the flow is built again.
export function flow$clear() {
  const context = this._context;
  // What it drew is still shown, so the next render erases it, even with nothing to draw.
  if (context.rendered) context.cleared = true;
  reset(context);
  return this;
}

// Draws a flow's tree: the steps whose reads changed run again, in the order they were built, then
// the steps built run, the composite shapes are expanded, and the tree is drawn. The flows built as
// composites expand, such as an axis's ticks, run as they're built, and what they read is recorded,
// so that a signal read by an axis draws the flow again. The tree is kept once it's drawn, so that
// drawing it again draws what changed, until the flow is built anew. A render that throws discards
// what was built, so that the next one, such as the next frame of an animation, starts anew rather
// than throwing the same error; one drawn again for a signal keeps it, so that the next change may
// draw it.
function renderContext(context, scheduled) {
  if (!context.renderer) throw new Error("No renderer: call flow.renderer(renderer) before flow.render().");
  try {
    // A tree drawn again replaces what it drew, rather than drawing over it like a new frame, as does
    // one drawn after the flow is cleared. What changes as it's drawn draws it again on the next frame.
    const again = context.rendered || context.cleared;
    context.stale = false;
    // The time of each phase is added to timings, if given, such as for a benchmark: the steps run,
    // the composites expanded, and the tree drawn.
    const {timings} = context;
    let t = timings && performance.now();
    replay(context);
    flush(context);
    if (timings) timings.replay += performance.now() - t;
    context.depth++;
    try {
      t = timings && performance.now();
      draw(context, again);
      if (timings) timings.draw += performance.now() - t - context.expanding;
    } finally {
      context.depth--;
    }
    context.rendered = true;
    context.cleared = false;
    keep(context);
  } catch (error) {
    if (!scheduled) {
      discard(context, error);
      reset(context);
    }
    throw error;
  }
  // Once the flow is drawn, the callbacks given to know it run, such as to drop what the shapes no
  // longer drawn left.
  for (const callback of Array.from(context.drawn)) callback();
}

// The flows drawn into each renderer and its node, kept as long as they are: signals hold the steps
// that read them weakly, so a flow drawn into an element on the page, but held by no variable, would
// otherwise stop being drawn again once it's collected.
const kept = new WeakMap();

function keep(context) {
  const {renderer} = context;
  for (const key of [renderer, renderer.node?.()]) {
    if (key === null || (typeof key !== "object" && typeof key !== "function")) continue;
    let contexts = kept.get(key);
    if (!contexts) kept.set(key, (contexts = new Set()));
    contexts.add(context);
  }
}

// Draws a flow again on the next frame, once for any number of changes to the signals it reads, if
// it's drawn and anything changed by then, such as when it's drawn before.
export function request(context) {
  if (context.scheduled) return;
  context.scheduled = true;
  const frame = () => {
    context.scheduled = false;
    if (context.rendered && context.stale) renderContext(context, true);
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(frame);
  else setTimeout(frame, 0);
}

// The composite shapes expand and the tree is drawn with what they read recorded, so that a signal
// read by an axis, or by a shape as it draws, draws the flow again.
function draw(context, again) {
  tracking(context.expansion, () => drawTree(context, again));
}

// Draws the tree, then the overlays deferred as it's drawn, each under the translations it was drawn
// under; an overlay in an overlay is drawn with it.
function renderRoot(renderer, children, context, time) {
  // A draw starts with no translations, even if the last threw while drawing an overlay.
  translations.length = 0;
  const deferred = (overlays = []);
  try {
    renderChildren(renderer, children, () => 0, context, "", "", time);
  } finally {
    overlays = null;
    translations.length = 0;
  }
  for (const {child, j, path, scope, time, translations: T} of deferred) {
    renderer.save();
    for (const [x, y, r] of T) {
      renderer.translate(x, y);
      if (r !== undefined) renderer.rotate(r);
    }
    try {
      renderNode(renderer, child, j, context, path, scope, time);
    } finally {
      renderer.restore();
    }
  }
}

// Draws the tree with the text measured by its renderer, if it measures text, such as for the
// margins and the legends of charts.
function drawTree(context, again) {
  return measuring(context.renderer, () => drawTreeWith(context, again));
}

function drawTreeWith(context, again) {
  const {root, renderer} = context;
  const children = root._children;
  offsetsOf = new WeakMap();
  const t = context.timings && performance.now();
  expand(children, context);
  // The tree is settled before it's drawn: what the callbacks changed, such as the layout of a
  // parent by what its nested charts need, is built again, up to three times. What settling changed
  // is drawn now, rather than again on the next frame, even if it doesn't hold after three times,
  // so that a tree that never settles isn't drawn again on every frame.
  for (let round = 0; round < 3 && unsettled(context); round++) {
    replay(context);
    flush(context);
    expand(children, context);
    context.stale = false;
  }
  context.expanding = context.timings ? performance.now() - t : 0;
  if (context.timings) context.timings.expand += context.expanding;
  if (!context.transitionState) context.transitionState = {};
  // With keyframes, each moment is recorded as a scene, and the scenes are played in turn, with
  // transitions even if they're off.
  if (hasKeyframe(children)) {
    const transition = transitionOptions(context.transition || true);
    const scenes = [];
    const time = {m: 0, count: 1, timings: [], inside: false};
    for (let m = 0; m < time.count; m++) {
      const target = recorder();
      time.m = m;
      time.timings = [];
      renderRoot(target, children, context, time);
      scenes.push({primitives: target.recorded, timing: sceneTiming(time.timings)});
    }
    play(context.transitionState, renderer, scenes, transition);
    return;
  }
  // With transitions, what's drawn is recorded, then animated from what the renderer shows; without,
  // a sequence of keyframes playing is stopped first, so that it doesn't draw over the new chart.
  const transition = transitionOptions(context.transition);
  if (!transition) stopSequence(context.transitionState);
  const target = transition ? recorder() : renderer;
  if (again && !transition) renderer.erase?.();
  // The children are drawn as in the scenes of keyframes, with the same paths, so that a render
  // after keyframes matches what they show.
  renderRoot(target, children, context);
  if (transition) animate(context.transitionState, renderer, target.recorded, transition);
  else if (renderer.render) renderer.render();
}
