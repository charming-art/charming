import {mark} from "../../core/shape/define.js";
import {isPolar, wedgeDistance, wedgesOf} from "../interaction/polar.js";
import {register} from "../interaction/registry.js";
import {originOf} from "../transform/scales.js";
import {selectionOf} from "../selection.js";

// The box of a row on the screen, from its position to its extents, such as a bar or a stacked
// segment, else its point, and its middle.
export function pointsOf(I, {x: X = [], x1: X1, y: Y = [], y1: Y1}, [ox, oy]) {
  return I.map((i) => {
    const x = ox + (X[i] ?? 0);
    const y = oy + (Y[i] ?? 0);
    const x1 = X1 ? ox + X1[i] : x;
    const y1 = Y1 ? oy + Y1[i] : y;
    return {
      i,
      x0: Math.min(x, x1),
      x1: Math.max(x, x1),
      y0: Math.min(y, y1),
      y1: Math.max(y, y1),
      x: (x + x1) / 2,
      y: (y + y1) / 2,
    };
  });
}

// The region of a group of rows: its frame, in the coordinates of the root, and its rows on the
// screen, their boxes, or in a polar frame, their wedges, within the square around its outer
// radius, with its center; and what the interactor picks the rows by, rows, such as their group,
// values and accessors.
export function regionOf(flow, value, frame, [ox, oy], {width, height}, rows = {}) {
  if (isPolar(frame)) {
    const {cx, cy, outerRadius: r} = frame;
    return {
      left: cx - r + ox,
      right: cx + r + ox,
      top: cy - r + oy,
      bottom: cy + r + oy,
      origin: [ox, oy],
      polar: frame,
      points: wedgesOf(flow._data, value, frame, [ox, oy]),
      ...rows,
    };
  }
  const {left = 0, right = width, top = 0, bottom = height} = frame ?? {};
  return {
    left: left + ox,
    right: right + ox,
    top: top + oy,
    bottom: bottom + oy,
    origin: [ox, oy],
    points: pointsOf(flow._data, value, [ox, oy]),
    ...rows,
  };
}

// The distance from a point to a range, zero inside it.
function gap(v, v0, v1) {
  return v < v0 ? v0 - v : v > v1 ? v - v1 : 0;
}

// The row of a region nearest the pointer, by the distance to its box weighted along each axis, so
// that the bar under the pointer is picked rather than a shorter one whose middle is nearer; of rows
// as near, such as segments sharing an edge, the one whose middle is nearest. A row is picked if it's
// within maxDistance. The regions under the pointer are searched, such as the cell of a facet, or
// the only one there is, such as the plot of a chart, as the pointer may be near it from its margins.
// In a polar frame, the rows are wedges, such as slices, or points, and the distances are along the
// angle, by the arc at the pointer's radius, and along the radius.
export function nearestOf([px, py], regions, [kx, ky], maxDistance) {
  // A polar region, such as a pie nested at a point, is near the pointer within maxDistance of the
  // square around it, as its wedges may be hit from past their outer radius.
  const inside = regions.filter(({left, right, top, bottom, polar}) => {
    const k = polar ? maxDistance : 0;
    return px >= left - k && px <= right + k && py >= top - k && py <= bottom + k;
  });
  const candidates = inside.length ? inside : regions.length === 1 ? regions : [];
  let nearest = null;
  let min = Infinity;
  let minMiddle = Infinity;
  for (const region of candidates) {
    for (const point of region.points) {
      // In a polar frame, the weights are along the angle and the radius, such as nearest by angle.
      const [d, middle] = region.polar
        ? wedgeDistance(region.polar, region.origin, [px, py], point, [kx, ky])
        : [
            Math.hypot(kx * gap(px, point.x0, point.x1), ky * gap(py, point.y0, point.y1)),
            Math.hypot(kx * (point.x - px), ky * (point.y - py)),
          ];
      if (d < min || (d === min && middle < minMiddle)) [min, minMiddle, nearest] = [d, middle, {region, point}];
    }
  }
  return min <= maxDistance ? nearest : null;
}

// What a selection compares a value by, like InternSet: its primitive value, such as a date by its
// time, else the object itself.
function keyOf(value) {
  return value !== null && typeof value === "object" ? value.valueOf() : value;
}

// The clause of the row picked, and what tells it apart from others, compared as the clause
// matches: by default, the row, by its key if it has one, else its datum; with the value of a
// channel shared, such as shared: "x", every row with the same value of it in the data, such as
// every series at the date hovered, from the accessor of the channel that cm.encode recorded.
export function clauseOf({region, point: {i}}, shared) {
  const {group, value, accessors = {}} = region;
  const datum = group[i];
  if (shared !== undefined && accessors[shared]) {
    const v = accessors[shared](datum);
    return [
      {value: accessors[shared], values: [v]},
      {kind: shared, id: keyOf(v)},
    ];
  }
  const key = value.key?.[i];
  if (key !== undefined) return [{keys: [key]}, {kind: "key", id: keyOf(key)}];
  return [{datums: [datum]}, {kind: "datum", id: datum}];
}

export const same = (a, b) => a === b || (a && b && a.kind === b.kind && Object.is(a.id, b.id));

function interactor(weights) {
  // An interactor: it draws nothing, but listens to the pointer over the renderer, and sets the
  // clause of the row nearest it in a selection, given as as, or removes it when the pointer leaves
  // or is too far, more than maxDistance pixels; with shared, it chooses every row that shares the
  // value of a channel with it, such as shared: "x", as cm.tip's shared describes them. Its clause is
  // that of source, the interactor by default, or a name given, such as for test's except. It
  // searches the rows of its flow in cm.plane, and in facets, those of the cell under the pointer.
  function nearest(flow, value, {frame, group, index, accessors, options = {}} = {}) {
    const {maxDistance = 40, source = flow._parent} = options;
    const selection = selectionOf(options.as);
    if (!selection) return;
    // Shared true shares the position the interactor is nearest along, x for cm.nearestX and
    // cm.nearest, and y for cm.nearestY, as cm.tip's does.
    const shared = options.shared === true ? (weights[0] >= weights[1] ? "x" : "y") : options.shared;
    const node = flow._parent;
    const renderer = flow.renderer();
    const [ox, oy] = originOf(node, index);
    const {width, height} = renderer._props;
    const entry = register(
      renderer,
      node,
      index,
      regionOf(flow, value, frame, [ox, oy], {width, height}, {group, value, accessors}),
      flow._context,
    );
    // The clause is set only when the row picked changes, as setting it draws the flow again.
    const set = (picked) => {
      const [clause, id] = picked ? clauseOf(picked, shared) : [null, undefined];
      if (same(id, entry.last)) return;
      entry.last = id;
      selection.set(source, clause);
    };
    entry.move = (point) => set(nearestOf(point, entry.regions, weights, maxDistance));
    entry.leave = entry.drop = () => set(null);
  }
  // An interactor receives its options as they are, such as its selection.
  return mark(nearest);
}

// Like Plot's pointerX, the nearest row along x, then along y.
export const nearestX = interactor([1, 0.01]);

// Like Plot's pointerY, the nearest row along y, then along x.
export const nearestY = interactor([0.01, 1]);

// The nearest row by distance.
export const nearest = interactor([1, 1]);
