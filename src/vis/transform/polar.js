import {scaleRadial} from "d3-scale";
import {arc} from "d3-shape";
import {axisX, axisY, outerReach} from "../shape/axis.js";
import {polarLabelBoxes, polarSpokeBoxes} from "../shape/axisPolar.js";
import {titleRoom} from "../shape/axisUtils.js";
import {legend, rightLegends, topLegends} from "../shape/legend.js";
import {reservedOfPlane} from "./plane.js";
import {circle} from "../../core/shape/circle.js";
import {ellipse} from "../../core/shape/ellipse.js";
import {arc as arcShape} from "../../core/shape/arc.js";
import {g} from "../../core/shape/g.js";
import {keyframe} from "../../core/shape/keyframe.js";
import {text} from "../../core/shape/text.js";
import {wedge} from "../shape/wedge.js";
import {areaRadial, areaX, areaY} from "../shape/area.js";
import {label} from "../shape/label.js";
import {lineRadial, lineX, lineY} from "../shape/line.js";
import {
  allKeysOf,
  axisHint,
  byScaleName,
  checkScaleNames,
  resolutionOf,
  positionNames,
  withScaleTypes,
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
  polarPoint,
  positionRecord,
  positionOptions,
  positionScale,
  scaleContext,
  scaleName,
  scaledKeys,
  recordBy,
  scalesByOf,
  sharedScale,
  withoutHints,
  withScaleOptions,
  withSeries,
} from "./scales.js";
import {report} from "./layout.js";

// The channels of the two positions: x and x1, and y and y1.
const keysX = ["x", "x1"];
const keysY = ["y", "y1"];

// The options of cm.polar itself, which can't name a scale: those of cm.plane, and its angles and
// hole.
const reservedOfPolar = [...reservedOfPlane, "innerRadius", "startAngle", "endAngle"];

// The angles of categories at points around a circle, a single turn: as the first and the last
// would meet, n categories are a step apart, a circle over n, such as the spokes of a radar chart.
// Over any other span, such as more than a turn, their ends don't meet, so they span it.
function aroundOf(x, [a0, a1]) {
  const n = x.domain?.length;
  if (x.resolved !== "point" || !(n > 1) || Math.abs(Math.abs(a1 - a0) - 2 * Math.PI) > 1e-9) return [a0, a1];
  return [a0, a0 + ((a1 - a0) * (n - 1)) / n];
}

// Rows from start to end, for a position that isn't encoded, such as the radius of a pie.
function span(n, [start, end]) {
  return [Array.from({length: n}, () => start), Array.from({length: n}, () => end)];
}

// The radial scale can be named, like the other types of scales.
function radial(type) {
  return type === "radial" ? scaleRadial() : type;
}

// The sides of the axes of cm.polar: the angle axis on its default ring with axis true, outside it
// and inside the hole with "both"; the radius axis has one side.
const sidesOfPolar = {x: {first: undefined, both: ["outer", "inner"]}, y: {first: undefined, both: [undefined]}};

// Resolves the scales of the channels, and maps positions to polar coordinates: x to the angle,
// clockwise from 12 o'clock like d3.arc, and y to the radius, with a radial scale so that areas
// grow with values. A pie is then a stack along x, and a rose a spread along x. The center is kept
// in cx and cy for cm.wedge. A renderer without a given size is resized to 640 × 640. As in cm.plane,
// the scales are resolved once for all the contexts, unless resolve makes a position independent,
// and a nested context is drawn in the frame of its parent row, such as a pie glyph in a width ×
// height box. The resolved scales are kept in context.scales, and the polar frame in context.frame.
// With clip, the marks are clipped to the frame: its disc, ring or sector, unless a mark gives its
// own clip option, as in cm.plane. As in cm.plane, the options of scales are given by name, such as
// {y: {type: "linear"}} for the radius, and colors, radii and opacities, with their guides, and the
// timings of transitions, which share one scale, time, such as {time: {range: [0, 3000]}}; unlike
// it, a polar chart draws no axes unless asked, such as {x: {axis: true}}. Its own options,
// innerRadius, startAngle and endAngle, and those of cm.plane, width, height, the margins, resolve
// and clip, are reserved: they can't name a scale, and a scale named so throws, as in cm.plane.
export function polar(
  flow,
  data,
  {
    innerRadius = 0,
    startAngle = 0,
    endAngle = 2 * Math.PI,
    width,
    height,
    margin,
    marginTop,
    marginRight,
    marginBottom,
    marginLeft,
    resolve: resolution = {},
    clip = false,
    // The other options are the options of scales, by name, such as y, fill or a named radius.
    ...options
  } = {},
) {
  if (!data) throw new Error("No channels: call flow.transform(cm.encode, channels) before cm.polar.");
  const renderer = flow.renderer();
  if (!renderer) throw new Error("No renderer: call flow.renderer(renderer) before cm.polar.");
  checkScaleNames(data, reservedOfPolar, "cm.polar");
  options = withScaleTypes(options, positionNames(data, keysX, keysY), ["radial"]);
  const nested = isNested(flow);
  data = data.map((context) =>
    withScaleOptions(withSeries(context), options, [
      [keysX, "x"],
      [keysY, "y"],
    ]),
  );

  // The scales shared by all the contexts: colors, and positions unless they're independent,
  // resolved before the frame, as they don't depend on it, so that what the axes and legends draw
  // can be measured for the margins. Like cm.plane, a position is shared by the name of its scale,
  // the axis by default.
  const colors = channelScales(merge(data, scaledKeys), channelHints(data));
  const resolved = resolutionOf(resolution);
  const independent = (name) => resolved[name] === "independent";
  // The type and domain of a position: the options of its scale, unless it has bands, else its
  // hint; the radius is radial by default, so that areas grow with values.
  const positionOf = (hints, keys, name, fallback) => {
    const {type, ...own} = positionOptions(hints, options[name]);
    return {...own, type: radial(type ?? hints[0]?.type ?? fallback)};
  };
  const sharedOf = (keys, axis, fallback) =>
    new Map(
      Array.from(byScaleName(data, keys, axis), ([name, contexts]) => {
        if (independent(name)) return [name, null];
        const all = allKeysOf(contexts, keys, axis);
        const hints = contexts.map(({hints = {}}) => axisHint(hints, keys));
        return [name, sharedScale(contexts, all, keys, positionOf(hints, keys, name, fallback))];
      }),
    );
  const sharedX = sharedOf(keysX, "x");
  const sharedY = sharedOf(keysY, "y", "radial");
  // A radius by the categories of the angle, {y: {by: "x"}}, such as the spokes of a radar chart in
  // their own units, has a scale per category, linear and from zero unless given, and an axis along
  // each spoke: shared by the contexts, or, resolved as independent, of each context's own rows.
  const firstHints = data[0]?.hints ?? {};
  const nameBy = scaleName(firstHints, keysY, "y");
  const base = {type: "linear", zero: true};
  const byOf = scalesByOf(
    data,
    keysY,
    keysX[0],
    {other: "x", hints: firstHints, base, independent: independent(nameBy)},
    options[nameBy],
  );
  const byYOf = (context) => byOf?.(context) ?? null;

  // The angles of a context, recorded for its axis: they don't depend on the frame.
  const angleRecordOf = ({value, hints = {}}) => {
    const hintX = axisHint(hints, keysX);
    const nameX = scaleName(hints, keysX, "x");
    const ownX = positionOf([hintX], keysX, nameX);
    const ownKeysX = keysOf(value, hints, keysX, "x");
    const x = sharedX.get(nameX) || positionScale(value, ownKeysX, {...ownX, domain: ownX.domain ?? hintX.domain});
    const rangeX = aroundOf(x, hintX.reverse ? [endAngle, startAngle] : [startAngle, endAngle]);
    return {nameX, recordX: callable(labeled(positionRecord(x, rangeX, hintX), hintX), options[nameX])};
  };

  // The polar frame of a box inside margins: a disc, or a ring, centered in it.
  const frameOf = ({left, right, top, bottom, nested}, {top: mt, right: mr, bottom: mb, left: ml}) => {
    const l = left + ml;
    const r = right - mr;
    const t = top + mt;
    const b = bottom - mb;
    const outerRadius = Math.max(0, Math.min(r - l, b - t) / 2);
    const r0 = innerRadius * outerRadius;
    // The left of the box inside the margins is kept for the legends at the top, which start there.
    const frame = {type: "polar", cx: (l + r) / 2, cy: (t + b) / 2, innerRadius: r0, outerRadius, startAngle, endAngle};
    frame.left = l;
    // Like cm.plane's, a nested frame is marked, so that its axes leave titles to the outer chart.
    return nested ? {...frame, nested} : frame;
  };

  let frames, legendX, legendAt;
  if (nested) {
    // A nested chart has no margins by default: its parent leaves the room. In a grid of cells,
    // such as facets, its legends are drawn once for the grid, with room kept for them at its
    // edges, as gridFrames lays out.
    const margins = {top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft};
    for (const side in margins) margins[side] ??= margin ?? 0;
    const {width: rendererWidth} = renderer._props;
    const legends = (left, height) => ({
      top: topLegends(data, colors, options, rendererWidth - 3 - left),
      right: rightLegends(data, colors, options, height),
    });
    const boxes = nestedFrames(flow, data, {width, height});
    const grid = gridFrames(boxes, {
      legends,
      outer: outerReach,
      shared: typeof flow._data !== "function",
    });
    frames = grid.frames.map((box) => frameOf(box, margins));
    legendAt = grid.legendAt;
    // What the grid asks of the charts its cells are in is reported to them, rather than changed,
    // with the size of its cells: a disc fills its cell, as a continuous position does.
    const fill = (room) => ({categories: 0, continuous: true, room});
    const size = {x: fill(grid.room.x), y: fill(grid.room.y)};
    const sized = boxes.filter((box) => box.cell).map(({cell}) => ({layout: cell.layout, size}));
    report(flow, [...grid.asked, ...sized]);
  } else {
    // The margins that aren't given are 40, like the default margin, and grow to fit what's drawn
    // past the disc: the tick labels of an angle axis on the outer ring, and the legends on the
    // right, 3px from the edges of the chart, and the legends at the top, over the margin unless
    // marginTop is given. As the disc shrinks and moves with the margins, each growth takes in about
    // half of what's past the edge, so they grow until it's under a thousandth of a pixel, up to 30
    // times; a given margin, or margin for every side, stays as it is.
    const {auto, width: rendererWidth, height: rendererHeight} = renderer._props;
    width ??= auto?.width ? 640 : rendererWidth;
    height ??= auto?.height ? 640 : rendererHeight;
    renderer.resize?.(width, height);
    ({width, height} = renderer._props);
    const box = {left: 0, right: width, top: 0, bottom: height};
    const given = {top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft};
    const base = {};
    for (const side in given) base[side] = given[side] ?? margin ?? 40;
    // The legends at the top start at the left margin, so they're measured again as it grows.
    const legendsAt = (left) => (given.top === undefined ? topLegends(data, colors, options, width - 3 - left) : 0);
    let legendRoom = legendsAt(base.left);
    const margins = {...base, top: base.top + legendRoom};
    // The titles of the axes asked, given by labels, sit in the corners, the angle's at the bottom
    // and the radius's at the top, so the outer labels keep clear of their rows.
    const titled = {x: false, y: false};
    for (const {hints = {}} of data) {
      const nameX = scaleName(hints, keysX, "x");
      const nameY = scaleName(hints, keysY, "y");
      const {x, y} = guidesOf(null, options, nameX, nameY, sidesOfPolar, {x: [], y: []});
      if (x.anchors.length && options[nameX]?.label != null) titled.x = true;
      if (y.anchors.length && options[nameY]?.label != null) titled.y = true;
    }
    // What's drawn past the disc for margins: the tick labels of the outer angle axes, and of the
    // radius axes by its categories, along the spokes, and the legends on the right, like cm.plane's,
    // past those labels, or right of a given margin, which they add to, ending 3px from the right of
    // the chart.
    const layoutAt = (margins) => {
      const frame = frameOf(box, margins);
      const boxes = [];
      for (const context of data) {
        if (!hasAny(context.value, keysOf(context.value, context.hints ?? {}, keysX, "x"))) continue;
        const {nameX, recordX} = angleRecordOf(context);
        const nameY = scaleName(context.hints ?? {}, keysY, "y");
        const {x: guide, y: guideY} = guidesOf(null, options, nameX, nameY, sidesOfPolar, {x: [], y: []});
        const {anchors, ...axis} = guide;
        for (const anchor of anchors) boxes.push(...polarLabelBoxes(frame, recordX, {...axis, anchor}));
        const byY = byYOf(context);
        if (byY?.size && guideY.anchors.length) {
          const {innerRadius: r0, outerRadius: r1} = frame;
          const hintY = axisHint(context.hints ?? {}, keysY);
          const range = hintY.reverse ? [r1, r0] : [r0, r1];
          const {byX: records} = recordBy(byY, range, hintY, options[nameY], "byX");
          boxes.push(...polarSpokeBoxes(frame, records, recordX, guideY));
        }
      }
      const legendWidth = rightLegends(data, colors, options, 2 * frame.outerRadius);
      const reach = Math.max(0, ...boxes.map(([, , x1]) => x1 - (frame.cx + frame.outerRadius)));
      const legendX =
        margin !== undefined && given.right === undefined
          ? width - 3 - legendWidth
          : frame.cx + frame.outerRadius + reach + 12;
      return {boxes, legendWidth, legendX};
    };
    for (let pass = 0; pass < 30; pass++) {
      const layout = layoutAt(margins);
      const {boxes, legendWidth} = layout;
      legendX = layout.legendX;
      let grown = false;
      const grow = (side, over) => {
        if (given[side] === undefined && over > 1e-3) [margins[side], grown] = [margins[side] + over, true];
      };
      if (margin === undefined) {
        const top = legendRoom + 3 + (titled.y ? titleRoom() : 0);
        const bottom = height - 3 - (titled.x ? titleRoom() : 0);
        grow("left", Math.max(0, ...boxes.map(([x0]) => 3 - x0)));
        grow("top", Math.max(0, ...boxes.map(([, y0]) => top - y0)));
        grow("bottom", Math.max(0, ...boxes.map(([, , , y1]) => y1 - bottom)));
        const right = Math.max(...boxes.map(([, , x1]) => x1), legendWidth ? legendX + legendWidth : -Infinity);
        grow("right", right - (width - 3));
      } else if (given.right === undefined) {
        // A given margin holds the disc and its labels; the legends on the right add to it.
        const next = margin + (legendWidth ? 12 + legendWidth + 3 : 0);
        if (next !== margins.right) [margins.right, grown] = [next, true];
      }
      // As the left margin grows, the legends at the top may wrap into more rows.
      const room = legendsAt(margins.left);
      if (room !== legendRoom) [margins.top, legendRoom, grown] = [margins.top + room - legendRoom, room, true];
      if (!grown) break;
    }
    legendX = layoutAt(margins).legendX;
    frames = data.map(() => frameOf(box, margins));
  }

  // The id of the chart's guides, which tells them apart from the guides of other charts.
  const id = {};
  return data.map((context, j) => {
    const {value, hints = {}} = context;
    const byY = byYOf(context);
    // The channels of this context's scales: its positions, and the channels that join them here.
    const ownKeysX = keysOf(value, hints, keysX, "x");
    const ownKeysY = keysOf(value, hints, keysY, "y");
    const frame = frames[j];
    const {cx, cy, innerRadius: r0, outerRadius} = frame;
    const hintX = axisHint(hints, keysX);
    const hintY = axisHint(hints, keysY);
    const nameX = scaleName(hints, keysX, "x");
    const nameY = scaleName(hints, keysY, "y");
    // Reversed, the angles go counterclockwise, and large values sit near the center.
    const rangeY = hintY.reverse ? [outerRadius, r0] : [r0, outerRadius];
    const ownX = positionOf([hintX], keysX, nameX);
    const ownY = positionOf([hintY], keysY, nameY, "radial");
    const x = sharedX.get(nameX) || positionScale(value, ownKeysX, {...ownX, domain: ownX.domain ?? hintX.domain});
    const y = sharedY.get(nameY) || positionScale(value, ownKeysY, {...ownY, domain: ownY.domain ?? hintY.domain});
    const rangeX = aroundOf(x, hintX.reverse ? [endAngle, startAngle] : [startAngle, endAngle]);

    const recordX = callable(labeled(positionRecord(x, rangeX, hintX), hintX), options[nameX]);
    // By the categories of the angle, the record of the radius is that of the first, with those of
    // all of them, by category, as byX, for the axes along the spokes; each row is at the radius of
    // its category.
    const recordY = byY?.size
      ? recordBy(byY, rangeY, hintY, options[nameY], "byX")
      : callable(labeled(positionRecord(y, rangeY, hintY), hintY), options[nameY]);
    const positions = {x, y, rangeX, rangeY, ownKeysX, ownKeysY, recordX, recordY};
    const {scaled, newValue, scales} = scaleContext(flow, context, colors, positions);

    // A missing position fills its span: a pie has no y, so its wedges span the whole radius. Like a
    // stack, y is the outer radius and y1 the baseline.
    const n = Object.values(value)[0]?.length ?? 0; // all channels have one value per row
    // What's added to draw, rather than encoded, so that a string of a shape names a field, not it.
    const derived = [...(context.derived ?? []), "cx", "cy"];
    // A missing position spans the frame whichever way its scale goes.
    if (!hasAny(value, ownKeysY)) {
      [newValue[keysY[1]], newValue[keysY[0]]] = span(n, [r0, outerRadius]); // y outer, y1 inner
      derived.push(keysY[0], keysY[1]);
    }
    if (!hasAny(value, ownKeysX)) {
      [newValue[keysX[0]], newValue[keysX[1]]] = span(n, [startAngle, endAngle]);
      derived.push(keysX[0], keysX[1]);
    }
    newValue.cx = Array.from({length: n}, () => cx);
    newValue.cy = Array.from({length: n}, () => cy);
    // As in cm.plane, the frame is kept as a clip shape, and the clip option is the default of marks.
    const shape = {x: frame.cx, y: frame.cy, d: arc()(frame)};
    // Unlike cm.plane's, the axes of cm.polar are titled only by labels given to scales, such as
    // {y: {label: "Population"}}, not by field names, so that radial charts stay uncluttered.
    const titles = {x: options[nameX]?.label, y: options[nameY]?.label};
    // Unlike cm.plane, cm.polar draws axes only when asked, such as {x: {axis: true}}, as pies and
    // donuts have none.
    const guides = guidesOf(id, options, nameX, nameY, sidesOfPolar, {x: [], y: []});
    if (legendX !== undefined) guides.legendX = legendX;
    if (j === legendAt?.index) guides.legendAt = legendAt;
    return {
      ...withoutHints(scaled),
      value: newValue,
      scales,
      frame,
      titles,
      clip: shape,
      clipped: clip,
      guides,
      derived,
      project,
    };
  });
}

// The shapes that place the rows of cm.polar themselves, by their angles and radii, such as wedges
// and radial lines, and cm.g, whose nested charts are placed at the points of polar rows by their
// frames, and keyframes, which have no positions. Composites, such as axes and tips, do too. The
// lines and areas of a plane are left alone, as they sort their points along x or y, which on the
// screen isn't the order around the frame: in cm.polar, they're cm.lineRadial and cm.areaRadial.
const placed = new Set([wedge, lineRadial, areaRadial, label, g, keyframe, lineX, lineY, areaX, areaY]);

// The shapes centered in the box of their rows, from x to x1 and y to y1, unless a position is given
// in their options without its pair, like cm.circle, cm.ellipse, cm.arc and cm.text.
const centered = new Set([circle, ellipse, arcShape, text]);

// The values of a shape added to cm.polar, such as cm.circle or cm.text, at their points on the
// screen: x and y, an angle and a radius, become the point at that angle and radius around the
// center of the frame, vertex by vertex for a polygon of several per row. A shape centered in its
// box, such as a circle, is at the middle of the wedge, by angle and radius, as it would be in the
// middle of a box in a plane, and a circle without r fits it, as it fits its box. The other points
// of another shape are projected each, such as the other end of cm.link, from x1 and y1, or the
// third vertex of cm.triangle, from x2 and y2.
// The shapes that place the rows themselves keep their angles and radii.
function project(value, render, {frame, scales}, options = {}) {
  // Radial lines and areas between categories of angles at points, such as the spokes of a radar
  // chart, are straight, as nothing lies between them; between continuous angles, or bands, such as
  // a ribbon between bars, they follow the circle.
  if (render === lineRadial || render === areaRadial) {
    const type = scales?.x?.type;
    return type === "point" ? {...value, straight: true} : value;
  }
  if (!render.builtin || placed.has(render)) return value;
  const {x: X, y: Y, x1: X1, y1: Y1, x2: X2, y2: Y2} = value;
  if (!X && !Y) return value;
  const n = (X ?? Y).length;
  const at = (A, R) => {
    const xs = new Array(n);
    const ys = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = A?.[i] ?? 0;
      const r = R?.[i] ?? 0;
      // A row with vertices, such as a polygon, has arrays of angles and radii.
      if (Array.isArray(a) || Array.isArray(r)) {
        const m = Array.isArray(a) ? a.length : r.length;
        const points = Array.from({length: m}, (_, j) =>
          polarPoint(frame, Array.isArray(r) ? r[j] : r, Array.isArray(a) ? a[j] : a),
        );
        [xs[i], ys[i]] = [points.map(([x]) => x), points.map(([, y]) => y)];
      } else [xs[i], ys[i]] = polarPoint(frame, r, a);
    }
    return [xs, ys];
  };
  const middle = (V, V1) => V.map((v, i) => (v + V1[i]) / 2);
  const projected = {...value};
  if (centered.has(render)) {
    const spans = (key, key1) =>
      value[key] !== undefined &&
      value[key1] !== undefined &&
      (options[key] === undefined || options[key1] !== undefined);
    const [spanX, spanY] = [spans("x", "x1"), spans("y", "y1")];
    const A = spanX ? middle(X, X1) : X;
    const R = spanY ? middle(Y, Y1) : Y;
    [projected.x, projected.y] = at(A, R);
    if (render === circle || render === ellipse) radii(projected, render, value, {X, X1, Y, Y1, R, spanX, spanY});
    // Its box is its point, so that it's centered there, as it would be in its box.
    if (X1) projected.x1 = projected.x;
    if (Y1) projected.y1 = projected.y;
    states(projected, value, at, [["x", "y", A, R]]);
    return projected;
  }
  [projected.x, projected.y] = at(X, Y);
  if (X1 || Y1) [projected.x1, projected.y1] = at(X1 ?? X, Y1 ?? Y);
  if (X2 || Y2) [projected.x2, projected.y2] = at(X2 ?? X, Y2 ?? Y);
  states(projected, value, at, [
    ["x", "y", X, Y],
    ["x1", "y1", X1 ?? X, Y1 ?? Y],
    ["x2", "y2", X2 ?? X, Y2 ?? Y],
  ]);
  return projected;
}

// The radii of a circle or an ellipse centered in its wedge, from the halves of the wedge along the
// angle, the arc at its middle radius, and along the radius. A circle without r fits its wedge, as it
// fits its box in a plane: the smaller half. So does an ellipse without rx and ry, as its axes don't
// turn with the wedge. With one radius, the other is the half of its side, as in a plane, or else
// the one given.
function radii(projected, render, value, {X, X1, Y, Y1, R, spanX, spanY}) {
  if (!spanX && !spanY) return;
  const n = (X ?? Y).length;
  const halfX = spanX ? Array.from({length: n}, (_, i) => (Math.abs(X1[i] - X[i]) * Math.abs(R?.[i] ?? 0)) / 2) : null;
  const halfY = spanY ? Array.from({length: n}, (_, i) => Math.abs(Y1[i] - Y[i]) / 2) : null;
  const fit = halfX && halfY ? halfX.map((h, i) => Math.min(h, halfY[i])) : (halfX ?? halfY);
  if (render === circle) {
    if (value.r === undefined) projected.r = fit;
  } else if (value.rx === undefined && value.ry === undefined) {
    projected.rx = fit;
    projected.ry = fit;
  } else {
    projected.rx = value.rx ?? halfX ?? value.ry;
    projected.ry = value.ry ?? halfY ?? value.rx;
  }
}

// The states of a shape as it appears, enters or exits, such as enter: {y: 0}, are positions too,
// channels such as enterY: the angle or radius of a state replaces that of the row, and the point
// they make is projected, both of its coordinates, such as a circle entering from the center.
function states(projected, value, at, pairs) {
  for (const stage of ["appear", "enter", "exit"]) {
    for (const [kx, ky, A, R] of pairs) {
      const sx = stage + kx[0].toUpperCase() + kx.slice(1);
      const sy = stage + ky[0].toUpperCase() + ky.slice(1);
      if (!value[sx] && !value[sy]) continue;
      // A row without a state keeps its own angle or radius.
      const or = (S, V) => (S ? S.map((v, i) => v ?? V?.[i]) : V);
      [projected[sx], projected[sy]] = at(or(value[sx], A), or(value[sy], R));
    }
  }
}

// The axes and legends that a polar chart draws, when asked, before the shapes added to it.
polar.marks = () => guideMarks({axisX, axisY, legend});
