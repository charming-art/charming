import {signal} from "../../core/signal.js";
import {cleanup, settle} from "../../core/flow/step.js";

// What the charts nested in the rows of a chart, such as facets, ask of it, for each of its
// contexts: that its positions follow the grid of cells they're laid out in, x and y, as {k, b},
// mapping p to k * p + b, and that its axes at the top and on the right move to the edges of the
// grid, edges. A chart lays itself out with what its nested charts asked when it was laid out last;
// once they're laid out, they report what they ask now, and if it changed, the chart is laid out
// again, before it's drawn. The layout of a chart is kept by its flow, from run to run.
const layouts = new WeakMap();

export function layoutOf(flow) {
  let layout = layouts.get(flow);
  if (!layout) layouts.set(flow, (layout = createLayout()));
  return layout;
}

function createLayout() {
  const version = signal(0);
  // The reports of the nested charts, in the order they first reported, so that a chart reporting
  // again keeps its place; one whose step ran again or was dropped without reporting again is
  // removed as the tree settles.
  const reports = new Map();
  let committed = new Map();
  return {
    // What the nested charts asked, by context, read by the chart as it's laid out.
    read() {
      version.value;
      return committed;
    },
    // Registers, as the chart is laid out, the settling of what its nested charts asked.
    settle(context) {
      settle(context, commit);
    },
    // Reports what a nested chart asks, as a map of the chart's contexts to what it asks of each,
    // withdrawn when the nested chart is laid out again or dropped.
    report(key, asked) {
      reports.set(key, {asked, live: true});
      cleanup(() => {
        const report = reports.get(key);
        if (report) report.live = false;
      });
    },
  };

  // What the nested charts ask together, the later ones over the earlier ones, as when they each
  // changed the chart in turn; if it changed, the chart is laid out again.
  function commit() {
    for (const [key, report] of reports) if (!report.live) reports.delete(key);
    const merged = new Map();
    for (const {asked} of reports.values()) {
      for (const [j, ask] of asked) merged.set(j, mergeAsk(merged.get(j) ?? {}, ask));
    }
    if (same(merged, committed)) return false;
    committed = merged;
    version.value++;
    return true;
  }
}

// What's asked of a context, the later over the earlier: the maps of the grid and the edges of its
// axes, and the largest size of the cells, along x and y.
function mergeAsk(own, {x, y, edges, size}) {
  if (x) own.x = x;
  if (y) own.y = y;
  if (edges) own.edges = {...own.edges, ...edges};
  if (size) own.size = mergeSize(own.size, size);
  return own;
}

function mergeSize(a = {}, b = {}) {
  const merged = {};
  for (const axis of ["x", "y"]) {
    const [s, t] = [a[axis], b[axis]];
    if (!s || !t) {
      if (s || t) merged[axis] = {...(s ?? t)};
      continue;
    }
    merged[axis] = {
      categories: Math.max(s.categories, t.categories),
      continuous: s.continuous || t.continuous,
      room: Math.max(s.room, t.room),
      ...((s.step || t.step) && {step: Math.max(s.step ?? 0, t.step ?? 0)}),
      ...((s.extent || t.extent) && {extent: Math.max(s.extent ?? 0, t.extent ?? 0)}),
    };
  }
  return merged;
}

// The size the charts nested in a chart ask of its cells, across its contexts, along x and y, if
// any: the most categories, whether any position is continuous, and the most room.
export function sizesOf(asked) {
  let sizes = null;
  for (const {size} of asked.values()) if (size) sizes = mergeSize(sizes ?? {}, size);
  return sizes;
}

function same(a, b) {
  if (a.size !== b.size) return false;
  for (const [j, own] of a) {
    const other = b.get(j);
    if (!other) return false;
    for (const key of ["x", "y"]) if (own[key]?.k !== other[key]?.k || own[key]?.b !== other[key]?.b) return false;
    const [e, f] = [own.edges ?? {}, other.edges ?? {}];
    if (e.top !== f.top || e.right !== f.right) return false;
    for (const axis of ["x", "y"]) {
      const [s, t] = [own.size?.[axis] ?? {}, other.size?.[axis] ?? {}];
      if (s.categories !== t.categories || s.continuous !== t.continuous || s.room !== t.room) return false;
      if (s.step !== t.step || s.extent !== t.extent) return false;
    }
  }
  return true;
}

// Gives a recorded position scale the map of the grid of cells nested in its chart, {k, b}, as
// the chart is laid out, which apply, invert and the axes follow; see gridFrames.
export function warpRecord(record, {k, b}) {
  const f = (p) => k * p + b;
  f.k = k;
  f.b = b;
  Object.defineProperty(record, "warp", {value: f, configurable: true});
}

// Moves the edges of a recorded position scale where its axes are drawn, such as the top of a grid
// of cells rather than the top of the frame, as its chart is laid out.
export function edgeRecord(record, edges) {
  Object.defineProperty(record, "edges", {value: edges, configurable: true});
}

// Reports what a nested chart, by its flow, asks of the charts its cells are in, as gridFrames
// returns it, each by the layout of its context, {registry, j}: of each context, the map of the
// last cell over the earlier ones, and the edges of all of them.
export function report(key, asked) {
  const byRegistry = new Map();
  for (const {layout, x, y, edges, size} of asked) {
    if (!layout) continue;
    const {registry, j} = layout;
    let own = byRegistry.get(registry);
    if (!own) byRegistry.set(registry, (own = new Map()));
    own.set(j, mergeAsk(own.get(j) ?? {}, {x, y, edges, size}));
  }
  for (const [registry, own] of byRegistry) registry.report(key, own);
}
