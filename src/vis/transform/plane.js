import {InternSet} from "d3-array";
import {discrete, point, scale} from "../../core/transform/scale.js";
import {axisX, axisY, extentX, extentY, outerReach} from "../shape/axis.js";
import {formatOf, labelOf, ticksOf, widthOf} from "../shape/axisUtils.js";
import {legend, rightLegends, topLegends} from "../shape/legend.js";
import {
  allKeysOf,
  axisHint,
  byScaleName,
  callable,
  channelHints,
  channelScales,
  guideMarks,
  gridFrames,
  guidesOf,
  hasAny,
  isNested,
  keysOf,
  labeled,
  merge,
  nestedFrames,
  positionRecord,
  positionOptions,
  positionScale,
  resolve,
  scaleDescriptors,
  scaleName,
  positionAt,
  scaleOf,
  scaledKeys,
  scalesBy,
  sharedScale,
  stackTimes,
  withoutHints,
  withScaleOptions,
  withSeries,
} from "./scales.js";
import {edgeRecord, layoutOf, report, sizesOf, warpRecord} from "./layout.js";

// Like Plot, the height is 400 for a continuous y; for a categorical y, a frame of 20px per
// category (up to 60) plus 10, and without y, a frame of 30px, each with the top and bottom margins
// of the chart, such as 70 without y with the default bottom axis, or more with an axis at the top.
function autoHeight(value, keys, scale, margins) {
  if (!hasAny(value, keys)) return 30 + margins;
  const n = categoriesOf(value, keys, scale);
  return n === null ? 400 : Math.min(60, n) * 20 + 10 + margins;
}

// The categories of a position, in bands or points, or null if it's continuous.
function categoriesIn(value, keys, {type, domain, band}) {
  const V = keys.filter((key) => key in value).flatMap((key) => Array.from(value[key]));
  return band?.domain ?? (discrete(type, V) ? (domain ?? Array.from(new InternSet(V))) : null);
}

// How many categories a position has, or null if it's continuous.
function categoriesOf(value, keys, scale) {
  return categoriesIn(value, keys, scale)?.length ?? null;
}

// The labels an axis of x draws for the categories of a recorded position scale, with the options
// of the axis, formatted as cm.axisX formats them.
function labelsOf(record, axis) {
  const scale = scaleOf(record);
  const format = formatOf(scale, axis);
  return ticksOf(scale, axis).map((d) => `${format(d) ?? ""}`);
}

// The width of a category along x, for a width "auto": 20px, or wider for the widest of the labels
// of its axis, if it draws one, plus 6px between them.
function stepOf(labels) {
  return labels ? Math.max(20, Math.ceil(Math.max(0, ...labels.map((label) => widthOf(label)))) + 6) : 20;
}

// The width of a chart with width "auto", along its categories of x: a step per category (up to
// 60) plus 10, or 640 for a continuous x or without x.
function categoriesWidth(n, step) {
  return n === null ? 640 : Math.min(60, n) * step + 10;
}

// Like Plot's height of facets, the height of a frame whose rows are cells of charts nested in it,
// count of them, as the charts ask: 20px per category of their y, or for a continuous y, at least 7
// rows of 20px, or 340px for one row of cells, up to 60 rows in all, plus the room their axes keep
// at the edges of the grid; and likewise along x, the width of a frame of count columns of cells.
// A cell may also ask for an extent in pixels, such as a chart whose own cells hold charts, for
// what they ask together.
function cellsSize(count, {categories, continuous, room, step = 20, extent = 0}, band) {
  // The cap and the floor are of rows of 20px, or a step: an extent, already in pixels, isn't cut,
  // and the cells get it in bands with padding between and around them, such as of cm.spreadY.
  const bands = Math.max(categories * step, continuous ? Math.max(7, 17 / count) * 20 : 0);
  const capped = Math.max(20, Math.min(60 * step, bands * count));
  const {paddingInner = 0, paddingOuter = 0} = band ?? {};
  const padded = paddingInner < 1 ? (count - paddingInner + 2 * paddingOuter) / (1 - paddingInner) : count;
  return Math.max(capped, extent * padded) + room;
}

// Rows at the middle of the frame, for a position that isn't encoded, such as y in a dot plot of
// x. The rows are counted from the encoded position, which may be a typed array.
function middle(value, keys, [start, end]) {
  const n = value[keys.find((key) => key in value)].length;
  return Array.from({length: n}, () => (start + end) / 2);
}

// What a chart draws past its plot on each side, for its margins, given the records of the
// positions of each context: its axes, as cm.axisX and cm.axisY draw them, on the sides of their
// guides, and their titles, on the first side of each axis. Past an axis of x is its title, 6 + 10;
// beside an axis of y, its title turned, 6 + 10, or level, in a row over or under the plot, of half
// a label, else the tick labels of an axis of x on that side, 6 and 10, shared with its title. The
// tick labels at the ends of an axis may also reach past the plot along it, such as half the last
// label of x past its right. Under a legend at the top, the title of y at the top is turned.
function measureSides(data, options, keysX, keysY, has, recordsOf, colors, stacks) {
  const reach = {top: 0, right: 0, bottom: 0, left: 0};
  // The axes of y on each side, by the name of their scale, which stack outward on it.
  const reachY = {left: new Map(), right: new Map()};
  const over = {top: 0, right: 0, bottom: 0, left: 0};
  const rows = {top: false, bottom: false};
  const level = {top: false, bottom: false};
  // A legend at the top is drawn for a scale resolved, as the axes tell, not a color as it is.
  const topLegend = scaledKeys.some((key) => options[key]?.legend && options[key].legend !== "right" && colors[key]);
  for (const context of data) {
    const hasX = has(context, keysX, "x");
    const hasY = has(context, keysY, "y");
    if (!hasX && !hasY) continue;
    const {nameX, nameY, recordX, recordY} = recordsOf(context);
    const {x, y} = guidesOf(null, options, nameX, nameY, sidesOfPlane, {x: ["bottom"], y: ["left"]});
    if (hasX) {
      x.anchors.forEach((side, i) => {
        const {reach: r, start, end} = extentX(recordX, x, side);
        reach[side] = Math.max(reach[side], r);
        over.left = Math.max(over.left, start);
        over.right = Math.max(over.right, end);
        if (i === 0 && recordX.label != null) rows[side] = true;
      });
      // A title longer than its axis reaches past its ends: from the middle, both ways, or from an
      // end, past the other one.
      const scale = scaleOf(recordX);
      const title = x.anchors.length ? labelOf(recordX, scale, "x", x) : null;
      if (title != null) {
        const [left, right] = [Math.min(...recordX.range), Math.max(...recordX.range)];
        const past = widthOf(title) - (right - left);
        const labelAnchor = x.labelAnchor ?? (scale.ticks ? "right" : "center");
        const [before, after] =
          labelAnchor === "center" ? [past / 2, past / 2] : labelAnchor === "right" ? [past, 0] : [0, past];
        over.left = Math.max(over.left, before);
        over.right = Math.max(over.right, after);
      }
    }
    if (hasY) {
      const labelAnchor = labelAnchorY(y, recordY, stacks);
      const turned = labelAnchor === "center" || (labelAnchor === "top" && topLegend);
      y.anchors.forEach((side, i) => {
        const {reach: r, start, end} = extentY(recordY, y, side);
        const titled = i === 0 && recordY.label != null;
        const own = r + (titled && turned ? 6 + 10 : 0);
        reachY[side].set(nameY, Math.max(reachY[side].get(nameY) ?? 0, own));
        over.top = Math.max(over.top, start);
        over.bottom = Math.max(over.bottom, end);
        if (titled && !turned) level[labelAnchor] = true;
      });
      // A turned title longer than its axis reaches past its ends: from the middle, both ways, or
      // from the top, under the bottom.
      const title = y.anchors.length && turned ? labelOf(recordY, scaleOf(recordY), "y", y, true) : null;
      if (title != null) {
        const [top, bottom] = [Math.min(...recordY.range), Math.max(...recordY.range)];
        const past = widthOf(title) - (bottom - top);
        const [above, below] = labelAnchor === "center" ? [past / 2, past / 2] : [0, past];
        over.top = Math.max(over.top, above);
        over.bottom = Math.max(over.bottom, below);
      }
    }
  }
  // The axes of y on a side stack outward, in order, 6px apart: each is offset by the reach of those
  // before it, and the side reaches past all of them.
  const offsets = {left: new Map(), right: new Map()};
  for (const side of ["left", "right"]) {
    let at = 0;
    for (const [name, r] of reachY[side]) {
      offsets[side].set(name, at);
      reach[side] = at + r;
      at += r + 6;
    }
  }
  // At the top or the bottom, an axis of x and a level title of y share a row of titles, past the
  // tick labels of x, or half a label without them.
  // On the right, the legends start past the farther of the axes and the ends of the labels of x.
  const extent = {left: Math.max(reach.left, over.left), right: Math.max(reach.right, over.right), offsets};
  for (const side of ["top", "bottom"]) {
    const row = rows[side] || level[side] ? 6 + 10 : 0;
    const past = reach[side] || (level[side] ? 5 : 0);
    extent[side] = Math.max(over[side], past + row);
  }
  return extent;
}

// The scales of y anchored on each side of a chart, by name, in order: those of a side with more
// than one stack outward on it.
function stacksOf(data, options, keysX, keysY, has, namesOf) {
  const stacks = {left: new Set(), right: new Set()};
  for (const context of data) {
    if (!has(context, keysY, "y")) continue;
    const {nameX, nameY} = namesOf(context);
    const {y} = guidesOf(null, options, nameX, nameY, sidesOfPlane, {x: ["bottom"], y: ["left"]});
    for (const side of y.anchors) stacks[side]?.add(nameY);
  }
  return stacks;
}

// Where the title of an axis of y is: as given, else at the top of a continuous scale, or along the
// middle of a discrete one, or of an axis stacked with others on its side, turned, so that their
// titles don't meet over them.
function labelAnchorY(y, record, stacks) {
  if (y.labelAnchor !== undefined) return y.labelAnchor;
  const [side] = y.anchors;
  if (stacks?.[side]?.size > 1) return "center";
  return scaleOf(record).ticks ? "top" : "center";
}

// A frame inset by margins.
function insetBy(frame, {top, right, bottom, left}) {
  return {
    ...frame,
    top: frame.top + top,
    right: frame.right - right,
    bottom: frame.bottom - bottom,
    left: frame.left + left,
  };
}

// What the axes asked of a chart nested in a grid of cells, such as facets, draw past each cell,
// given the records of the positions of each context in its cell: for each context, how far they
// reach past each side, across the axis or along it, as cm.axisX and cm.axisY draw them, on the
// sides along the edges of the grid, where they're drawn. Nested charts draw no titles.
function measureCells(data, options, keysX, keysY, has, recordsOf, frames) {
  return data.map((context, j) => {
    const room = {top: 0, right: 0, bottom: 0, left: 0};
    const {edges, empty} = frames[j];
    if (!edges || empty) return room;
    const hasX = has(context, keysX, "x");
    const hasY = has(context, keysY, "y");
    if (!hasX && !hasY) return room;
    const {nameX, nameY, recordX, recordY} = recordsOf(context, j);
    const {x, y} = guidesOf(null, options, nameX, nameY, sidesOfPlane, {x: [], y: []});
    if (hasX) {
      for (const side of x.anchors.filter((side) => edges[side])) {
        const {reach, start, end} = extentX(recordX, x, side);
        room[side] = Math.max(room[side], reach);
        if (edges.left) room.left = Math.max(room.left, start);
        if (edges.right) room.right = Math.max(room.right, end);
      }
    }
    if (hasY) {
      for (const side of y.anchors.filter((side) => edges[side])) {
        const {reach, start, end} = extentY(recordY, y, side);
        room[side] = Math.max(room[side], reach);
        if (edges.top) room.top = Math.max(room.top, start);
        if (edges.bottom) room.bottom = Math.max(room.bottom, end);
      }
    }
    return room;
  });
}

// The sides of the axes of a plane: the first is the side of axis true, and both are "both".
const sidesOfPlane = {
  x: {first: "bottom", both: ["bottom", "top"]},
  y: {first: "left", both: ["left", "right"]},
};

// Resolves the scales of the channels, and maps positions to the chart area with y up, inside
// margins that fit what the chart draws on each side, its axes, their titles and its legends,
// unless given. A renderer without a given size is resized, like Plot: 640 wide, with a height that
// depends on y. The scales are resolved once for all the contexts, so that facets compare; with
// resolve, a position can be inferred per context instead. Colors are always shared. The options of
// scales are given by name, like Plot's: the type, domain, reverse and label of a position, such as
// {y: {domain: [0, 100]}} or a named {length: {type: "log"}}; the type, domain, range, scheme and
// label of a color, such as {fill: {scheme: "PiYG"}}; and the type, domain, range and label of a
// radius or an opacity, such as {r: {range: [0, 20]}}. The timings of transitions, such as
// enterDelay: "start" and enterDuration: "length", share one scale, time, unless a timing names
// another: {time: {range: [0, 3000]}} plays them from 0 to the largest in 3s, and {time: {domain:
// [0, 1], range: [0, 600]}} at 600ms per unit; options given under the name of a timing, such as
// {enterDelay: {range: [0, 3000]}}, are its scale's; without a range, timings are milliseconds. The
// type "identity" leaves a color, radius or opacity as it is. Like Plot's, any scale also takes
// transform, a function of its values, such as (d) => d / 1000, or percent, mapping proportions to
// percentages; and a continuous one zero, to include 0 in its domain, but for log, nice, to round
// it, true or a count of ticks, a log scale rounding to powers of its base, and clamp, to pin
// values past it to its ends. The other options of the plane can't name a scale. Like Plot's, a
// chart draws the axes of its positions, at the bottom and the left: the options of a position also
// take axis, "top", "both" or null for x, "right", "both" or null for y, and the options of
// cm.axis, such as {x: {axis: "top", grid: true}}; a scale such as fill takes legend: true to draw
// its legend, and the options of cm.legend. An axis or legend added to the chart explicitly
// replaces the one of its kind drawn for the same scale, such as cm.axisY with anchor "right" for a
// second scale of y. In a nested flow, such as one chart per row of a parent mark, each context is
// drawn in the frame of its parent row: the cell of a band, or a width × height box around a point.
// The resolved scales are kept in context.scales, and the chart area in context.frame. With clip,
// the marks are clipped to the frame, like Plot's clip, such as bars sliding in from outside it,
// unless a mark gives its own clip option, false to draw outside it or true to be clipped without
// the plane's clip; axes aren't. A chart nested in a chart draws no axes unless asked, such as x:
// {axis: "bottom"}.
export function plane(
  flow,
  data,
  {
    width,
    height,
    margin,
    marginTop,
    marginRight,
    marginBottom,
    marginLeft,
    resolve: resolution = {},
    clip = false,
    keysX = ["x", "x1"],
    keysY = ["y", "y1"],
    // The other options are the options of scales, by name, such as x, fill or length.
    ...options
  } = {},
) {
  if (!data) throw new Error("No channels: call flow.transform(cm.encode, channels) before cm.plane.");
  const renderer = flow.renderer();
  if (!renderer) throw new Error("No renderer: call flow.renderer(renderer) before cm.plane.");
  const nested = isNested(flow);
  data = data.map((context) =>
    withScaleOptions(withSeries(context), options, [
      [keysX, "x"],
      [keysY, "y"],
    ]),
  );

  // The size and direction of y come from the first context with y. A position counts if it's
  // encoded, or if a channel shares its scale, such as {value: "v2", scale: "y"}.
  const has = ({value, hints = {}}, keys, name) => hasAny(value, keysOf(value, hints, keys, name));
  const hasY = data.some((context) => has(context, keysY, "y"));
  const {value: first = {}, hints: firstHints = {}} = data.find((context) => has(context, keysY, "y")) ?? data[0] ?? {};
  const firstY = keysOf(first, firstHints, keysY, "y");
  const hintY = axisHint(firstHints, keysY);
  const sizeY = {...hintY, ...positionOptions([hintY], options[scaleName(firstHints, keysY, "y")])};
  // Likewise, the size of x comes from the first context with x, for a width "auto".
  const hasX = data.some((context) => has(context, keysX, "x"));
  const {value: firstOfX = {}, hints: firstHintsX = {}} =
    data.find((context) => has(context, keysX, "x")) ?? data[0] ?? {};
  const firstX = keysOf(firstOfX, firstHintsX, keysX, "x");
  const hintX = axisHint(firstHintsX, keysX);
  const sizeX = {...hintX, ...positionOptions([hintX], options[scaleName(firstHintsX, keysX, "x")])};
  // A chart with width "auto" is as wide as its cells, or its categories of x, ask.
  const fitWidth = width === "auto";
  if (fitWidth) width = undefined;

  // The charts nested in the rows of this one ask of it, as it's laid out, that its positions follow
  // the grid of cells they're in, its axes its edges, and its height their sizes; it's laid out again
  // if that changes, before it's drawn. See gridFrames.
  const registry = layoutOf(flow);
  registry.settle(flow._context);
  const asked = registry.read();

  // The colors, radii and opacities shared by the contexts, and positions unless they're
  // independent, resolved before the frame, as they don't depend on it, so that what the axes and
  // legends draw can be measured for the margins. A position is shared with the contexts whose
  // positions use the same scale: the axis, by default, or a name given to it, such as x: {value:
  // "culmen_length_mm", scale: "length"}. The options of scales and resolve take any name, such as
  // {x: "independent"}.
  const colors = channelScales(merge(data, scaledKeys), channelHints(data));
  const independent = (name) => resolution[name] === "independent";
  const sharedOf = (keys, axis) =>
    new Map(
      Array.from(byScaleName(data, keys, axis), ([name, contexts]) => {
        if (independent(name)) return [name, null];
        const hints = contexts.map(({hints = {}}) => axisHint(hints, keys));
        return [
          name,
          sharedScale(contexts, allKeysOf(contexts, keys, axis), keys, positionOptions(hints, options[name])),
        ];
      }),
    );
  const sharedX = sharedOf(keysX, "x");
  const sharedY = sharedOf(keysY, "y");
  // A position by the categories of the other, such as {y: {by: "x"}} for parallel coordinates, has
  // a scale per category, such as per dimension, and its axes one per category, at each: shared by
  // the contexts, or, resolved as independent, of each context's own rows.
  const byOf = (keys, axis, otherKeys, other) => {
    const name = scaleName(axis === "y" ? firstHints : firstHintsX, keys, axis);
    if (options[name]?.by !== other) return null;
    const scalesOf = (data, hints) => scalesBy(data, keys, otherKeys[0], axisHint(hints, keys), options[name]);
    if (!independent(name)) {
      const shared = scalesOf(data, axis === "y" ? firstHints : firstHintsX);
      return () => shared;
    }
    const own = new WeakMap();
    return (context) => {
      if (!own.has(context)) own.set(context, scalesOf([context], context.hints ?? {}));
      return own.get(context);
    };
  };
  const byYOf = byOf(keysY, "y", keysX, "x");
  const byXOf = byOf(keysX, "x", keysY, "y");
  // The direction of a shared y comes from the first of its contexts with y. Values grow upward,
  // but categories in bands go down from the top, like Plot's ordinal y, unless the scale is
  // reversed. An independent y points its own way in each context.
  const firstHintsY = new Map(
    Array.from(byScaleName(data, keysY, "y"), ([name, contexts]) => [
      name,
      (contexts.find((context) => has(context, keysY, "y")) ?? contexts[0]).hints ?? {},
    ]),
  );
  const reverseOf = (hints) => {
    const {reverse, band} = axisHint(hints, keysY);
    return reverse ?? !band;
  };

  // The scales of the positions of a context in a frame, and their records, for the axes.
  const recordsOf = (context, frame) => {
    const {value, hints = {}} = context;
    const byY = byYOf?.(context);
    const byX = byXOf?.(context);
    const ownKeysX = keysOf(value, hints, keysX, "x");
    const ownKeysY = keysOf(value, hints, keysY, "y");
    const rangeX = [frame.left, frame.right];
    const rangeY = [frame.top, frame.bottom];
    const nameX = scaleName(hints, keysX, "x");
    const nameY = scaleName(hints, keysY, "y");
    const hintX = axisHint(hints, keysX);
    const hintY = axisHint(hints, keysY);
    if (hintX.reverse) rangeX.reverse();
    if (reverseOf(independent(nameY) ? hints : firstHintsY.get(nameY))) rangeY.reverse();
    // An independent position is inferred from its own context, with the options of its scale.
    const x =
      sharedX.get(nameX) || positionScale(value, ownKeysX, {...hintX, ...positionOptions([hintX], options[nameX])});
    const y =
      sharedY.get(nameY) || positionScale(value, ownKeysY, {...hintY, ...positionOptions([hintY], options[nameY])});
    const recordX = callable(labeled(positionRecord(x, rangeX, hintX), hintX), options[nameX]);
    const recordY = callable(labeled(positionRecord(y, rangeY, hintY), hintY), options[nameY]);
    return {
      x,
      y,
      rangeX,
      rangeY,
      nameX,
      nameY,
      ownKeysX,
      ownKeysY,
      // The axes of y by x stand along x: the one at its start, on the left, is measured for the
      // margins; those of x by y stand along y, the one at its end at the bottom.
      recordX: byX?.size ? recordBy(byX, rangeX, hintX, nameX, "byY", (c) => -recordY.apply(c)) : recordX,
      recordY: byY?.size ? recordBy(byY, rangeY, hintY, nameY, "byX", (c) => recordX.apply(c)) : recordY,
    };
  };
  // By the categories of the other position, the record of a position is that of the category at
  // the edge of the chart, the least by at, with the records of all of them, by category, as byX or
  // byY, for the axes; without rows, and so categories, it's the position's own.
  const recordBy = (scales, range, hint, name, property, at) => {
    const records = new Map(
      Array.from(scales, ([c, s]) => [c, callable(positionRecord(s, range, hint), options[name])]),
    );
    const [edge] = Array.from(records.keys()).sort((a, b) => at(a) - at(b));
    return Object.defineProperty(records.get(edge), property, {value: records});
  };

  let frames, legendX, legendAt, stacks, offsets;
  if (nested) {
    // A nested chart has no margins of its own by default: its parent's margins and bands leave the
    // room. In a grid of cells, such as facets, the axes asked of it, such as x: {axis: "bottom"},
    // are drawn on the cells along the edges of the grid, and its legends once for the grid, so
    // their room is kept at those edges, as gridFrames lays out. A given margin insets every cell
    // instead of keeping room for the axes; the legends keep theirs.
    const given = {top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft};
    const margins = Object.fromEntries(Object.keys(given).map((side) => [side, given[side] ?? margin ?? 0]));
    const auto = Object.values(given).includes(undefined) && margin === undefined;
    const need = (boxes) => {
      const frames = boxes.map((frame) => insetBy(frame, margins));
      const rooms = measureCells(
        data,
        options,
        keysX,
        keysY,
        has,
        (context, j) => recordsOf(context, frames[j]),
        frames,
      );
      return Object.fromEntries(
        Object.keys(given).map((side) => [
          side,
          given[side] !== undefined ? 0 : Math.max(0, ...rooms.map((room) => room[side])),
        ]),
      );
    };
    const {width: rendererWidth} = renderer._props;
    const legends = (left, height) => ({
      top: topLegends(data, colors, options, rendererWidth - 3 - left),
      right: rightLegends(data, colors, options, height),
    });
    const boxes = nestedFrames(flow, data, {width, height});
    const grid = gridFrames(boxes, {
      need: auto ? need : null,
      legends,
      outer: outerReach,
      shared: typeof flow._data !== "function",
    });
    frames = grid.frames.map((frame) => insetBy(frame, margins));
    legendAt = grid.legendAt;
    // What the grid asks of the charts its cells are in is reported to them, rather than changed,
    // with the size of its cells, along each position it has: its categories, or a continuous
    // position, and the room of its axes at the edges of the grid.
    const sizeOf = (value, keys, scale, room, step) => {
      const categories = categoriesIn(value, keys, scale);
      return {
        categories: categories?.length ?? 0,
        continuous: !categories,
        room,
        ...(step && categories && {step}),
      };
    };
    // A category along x is as wide as the labels its axis draws, if the charts draw one.
    const nameX = scaleName(firstHintsX, keysX, "x");
    const nameY = scaleName(firstHints, keysY, "y");
    const axisX = guidesOf(null, options, nameX, nameY, sidesOfPlane, {x: [], y: []}).x;
    const contextX = data.find((context) => has(context, keysX, "x"));
    const labelsX = axisX.anchors.length && contextX ? labelsOf(recordsOf(contextX, frames[0]).recordX, axisX) : null;
    // A chart without positions, such as the dots of a unit chart that cm.pack places, fills its
    // cell, as a continuous position does, like a disc of cm.polar.
    const fill = (room) => ({categories: 0, continuous: true, room});
    const size =
      hasX || hasY
        ? {
            ...(hasX && {x: sizeOf(firstOfX, firstX, sizeX, grid.room.x, labelsX && stepOf(labelsX))}),
            ...(hasY && {y: sizeOf(first, firstY, sizeY, grid.room.y)}),
          }
        : {x: fill(grid.room.x), y: fill(grid.room.y)};
    // A chart whose own cells hold charts asks for what they ask, in its rows and columns of them,
    // so that sizes add up from the innermost charts to the outermost.
    const inner = sizesOf(asked);
    const count = {
      x: hasX ? categoriesOf(firstOfX, firstX, sizeX) : 1,
      y: hasY ? categoriesOf(first, firstY, sizeY) : 1,
    };
    for (const axis of ["x", "y"]) {
      if (!inner?.[axis] || !count[axis]) continue;
      const own = size[axis] ?? {categories: 0, continuous: false, room: grid.room[axis]};
      const band = (axis === "x" ? sizeX : sizeY).band;
      size[axis] = {...own, extent: Math.max(own.extent ?? 0, cellsSize(count[axis], inner[axis], band))};
    }
    const sized =
      size.x || size.y ? boxes.filter((box) => box.cell).map(({cell}) => ({layout: cell.layout, size})) : [];
    report(flow, [...grid.asked, ...sized]);
  } else {
    // The margins that aren't given fit what's drawn on each side: the axes, their titles, the
    // ends of the tick labels past the plot, and the legends at the top and on the right, plus 3px,
    // and at least the floors of a chart without axes: 10 over y, else 0, and 20 on the other
    // sides. As the ticks of the axes depend on the size of the plot, which depends on the
    // margins, they're measured again until they hold, up to three times. The legends at the top
    // and on the right add to margin, unless marginTop or marginRight is given itself.
    const given = {top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft};
    const floors = {top: hasY ? 10 : 0, right: 20, bottom: 20, left: 20};
    const {auto, height: rendererHeight} = renderer._props;
    if (!fitWidth) width ??= auto?.width ? 640 : renderer._props.width;
    // Without a height, the cells of charts nested in its rows, in bands of y or in one row, are as
    // tall as they ask; with width "auto", the cells in its columns are as wide as they ask.
    const cells = sizesOf(asked);
    const rows = hasY ? categoriesOf(first, firstY, sizeY) : 1;
    const columns = hasX ? categoriesOf(firstOfX, firstX, sizeX) : 1;
    const heightOf = (margins) =>
      cells?.y && rows
        ? Math.ceil(cellsSize(rows, cells.y, sizeY.band) + margins)
        : autoHeight(first, firstY, sizeY, margins);
    // Its categories of x are as wide as the labels of its own axis, if it draws one, and its columns
    // of cells at least as wide, up to 60 of them.
    const axisX = guidesOf(null, options, scaleName(firstHintsX, keysX, "x"), "y", sidesOfPlane, {
      x: ["bottom"],
      y: [],
    }).x;
    const contextX = data.find((context) => has(context, keysX, "x"));
    const unit = {left: 0, right: 1, top: 0, bottom: 1};
    const labelsX = axisX.anchors.length && contextX ? labelsOf(recordsOf(contextX, unit).recordX, axisX) : null;
    const ownWidth = () => categoriesWidth(hasX ? categoriesOf(firstOfX, firstX, sizeX) : null, stepOf(labelsX));
    const widthOf = (margins) =>
      cells?.x && columns
        ? Math.ceil(Math.max(cellsSize(columns, cells.x, sizeX.band), labelsX ? ownWidth() : 0) + margins)
        : ownWidth() + (hasX && categoriesOf(firstOfX, firstX, sizeX) !== null ? margins : 0);
    const widthAt = (margins) => width ?? widthOf(margins.left + margins.right);
    let margins = Object.fromEntries(Object.keys(floors).map((side) => [side, given[side] ?? margin ?? floors[side]]));
    // The frame inside margins, with the height they give, and what's drawn past it.
    const frameAt = (margins) => {
      const frameHeight = height ?? (auto?.height ? heightOf(margins.top + margins.bottom) : rendererHeight);
      const right = widthAt(margins) - margins.right;
      return {top: margins.top, right, bottom: frameHeight - margins.bottom, left: margins.left};
    };
    // The scales of y on each side, which stack outward on it if there are more than one.
    const namesOf = ({hints = {}}) => ({nameX: scaleName(hints, keysX, "x"), nameY: scaleName(hints, keysY, "y")});
    stacks = stacksOf(data, options, keysX, keysY, has, namesOf);
    const measure = (margins) => {
      const frame = frameAt(margins);
      return measureSides(data, options, keysX, keysY, has, (context) => recordsOf(context, frame), colors, stacks);
    };
    const fit = (side, extent) => Math.max(floors[side], extent ? extent + 3 : 0);
    let room = measure(margins);
    for (let pass = 0; pass < 3; pass++) {
      const frame = frameAt(margins);
      const legendsTop = topLegends(data, colors, options, widthAt(margins) - 3 - margins.left);
      const legendsRight = rightLegends(data, colors, options, frame.bottom - frame.top);
      const next = {
        top: (given.top ?? margin ?? fit("top", room.top)) + (given.top === undefined ? legendsTop : 0),
        right:
          given.right ??
          (margin !== undefined
            ? margin + (legendsRight ? 12 + legendsRight + 3 : 0)
            : fit("right", room.right + (legendsRight ? 12 + legendsRight : 0))),
        bottom: given.bottom ?? margin ?? fit("bottom", room.bottom),
        left: given.left ?? margin ?? fit("left", room.left),
      };
      if (Object.keys(next).every((side) => next[side] === margins[side])) break;
      // What's drawn is measured on the margins kept, even past the last pass, for the legends.
      margins = next;
      room = measure(margins);
    }
    ({top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft} = margins);
    height ??= auto?.height ? heightOf(marginTop + marginBottom) : rendererHeight;
    width ??= widthOf(marginLeft + marginRight);
    renderer.resize?.(width, height);
    ({width, height} = renderer._props);
    const frame = {top: marginTop, right: width - marginRight, bottom: height - marginBottom, left: marginLeft};
    // The legends on the right start past the axes on the right of the plot, or past margin, which
    // they add to, if it's given.
    legendX = frame.right + (margin !== undefined && given.right === undefined ? margin : room.right) + 12;
    frames = data.map(() => frame);
    offsets = room.offsets;
  }

  // The guides of the contexts are drawn once per scale, for all of them: the id tells them apart
  // from the guides of other charts.
  const id = {};
  return data.map((context, j) => {
    const {value, hints = {}} = context;
    const frame = frames[j];
    const {x, y, rangeX, rangeY, nameX, nameY, ownKeysX, ownKeysY, recordX, recordY} = recordsOf(context, frame);
    const byY = byYOf?.(context);
    const byX = byXOf?.(context);
    const own = asked.get(j);
    if (own?.x) warpRecord(recordX, own.x);
    if (own?.y) warpRecord(recordY, own.y);
    if (own?.edges?.top !== undefined) edgeRecord(recordX, {top: own.edges.top});
    if (own?.edges?.right !== undefined) edgeRecord(recordY, {right: own.edges.right});

    // Colors are categorical by default, and positions are discrete points by default.
    const [scaledColors] = scale(flow, [context], scaleDescriptors(colors));
    // The rows arranged by cm.stackEnter are timed once their delays and durations are scaled.
    const colored = {...scaledColors, value: stackTimes(scaledColors.value, hints)};
    const descriptors = {};
    for (const key of ownKeysX)
      if (key in value && !byX?.size)
        descriptors[key] = {scale: x.type, domain: x.domain, range: rangeX, clamp: x.clamp};
    for (const key of ownKeysY)
      if (key in value && !byY?.size)
        descriptors[key] = {scale: y.type, domain: y.domain, range: rangeY, clamp: y.clamp};
    const [scaled] = scale(flow, [colored], descriptors, point);

    const scales = {...context.scales};
    for (const key in colors) scales[key] = labeled(resolve(colors[key]), hints[key]);
    // The scale is recorded as x or y, for axes, even if only channels that share it are encoded.
    if (hasAny(value, ownKeysX)) scales[keysX[0]] = recordX;
    if (hasAny(value, ownKeysY)) scales[keysY[0]] = recordY;
    for (const key of ownKeysX) if (key in value) scales[key] = recordX;
    for (const key of ownKeysY) if (key in value) scales[key] = recordY;

    const newValue = {...scaled.value};
    // A position by the categories of the other maps each row by the scale of its category, as the
    // other positions are mapped: by position, as their values were transformed by the options of
    // the scale already, and without the map of a grid nested in the chart, which is for its
    // records. A row of a category without a scale has no position.
    const mapBy = (keys, scales, range, C) => {
      if (!C) return;
      const maps = new Map(
        Array.from(scales, ([c, s]) => [c, positionAt(positionRecord(s, range, axisHint(hints, keys)))]),
      );
      for (const key of keys) {
        if (!(key in value)) continue;
        newValue[key] = Array.from(value[key], (v, i) => maps.get(C[i])?.(v) ?? NaN);
      }
    };
    if (byY?.size) mapBy(ownKeysY, byY, rangeY, value[keysX[0]]);
    if (byX?.size) mapBy(ownKeysX, byX, rangeX, value[keysY[0]]);
    // A position that isn't encoded is added to draw, so a string of a shape names a field, not it.
    const derived = [...(context.derived ?? [])];
    if (hasAny(value, ownKeysX) && !hasAny(value, ownKeysY)) {
      newValue[keysY[0]] = middle(value, ownKeysX, [frame.top, frame.bottom]);
      derived.push(keysY[0]);
    }
    if (hasAny(value, ownKeysY) && !hasAny(value, ownKeysX)) {
      newValue[keysX[0]] = middle(value, ownKeysY, [frame.left, frame.right]);
      derived.push(keysX[0]);
    }
    // The frame is kept as a clip shape, so that a mark can opt in with its own clip option; the
    // clip option is the default of the marks.
    const {left, top, right, bottom} = frame;
    const shape = {x: left, y: top, width: right - left, height: bottom - top};
    // The guides of the context, which its axes and legends draw: like Plot's, a chart has axes at
    // the bottom and the left by default, and a chart nested in a chart none unless asked.
    const guides = guidesOf(
      id,
      options,
      nameX,
      nameY,
      sidesOfPlane,
      nested ? {x: [], y: []} : {x: ["bottom"], y: ["left"]},
    );
    if (legendX !== undefined) guides.legendX = legendX;
    if (j === legendAt?.index) guides.legendAt = legendAt;
    // An axis of y stacked with others on its side is offset past those before it, its title turned.
    if (offsets && guides.y.anchors.some((side) => stacks[side]?.size > 1)) {
      const offset = {left: offsets.left.get(nameY) ?? 0, right: offsets.right.get(nameY) ?? 0};
      guides.y = {...guides.y, offsets: offset, labelAnchor: labelAnchorY(guides.y, recordY, stacks)};
    }
    const layout = {registry, j};
    return {
      ...withoutHints(scaled),
      value: newValue,
      scales,
      frame,
      clip: shape,
      clipped: clip,
      guides,
      derived,
      layout,
    };
  });
}

// The axes and legends that a chart draws, from the guides of its contexts, before the shapes
// added to it; one of the same kind added explicitly replaces them.
plane.marks = () => guideMarks({axisX, axisY, legend});
