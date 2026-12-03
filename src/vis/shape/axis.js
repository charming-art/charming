import {mark} from "../../core/shape/define.js";
import {link} from "../../core/shape/link.js";
import {text} from "../../core/shape/text.js";
import {polarAxisX, polarAxisY} from "./axisPolar.js";
import {
  axisOptions,
  boxOf,
  colorOf,
  countOf,
  font,
  formatOf,
  halfLabel,
  key,
  labelOf,
  positionOf,
  reachOf,
  scaleOf,
  ticksOf,
  titleGap,
  textHeight,
  titleRoom,
  widthOf,
} from "./axisUtils.js";
import {maybeKeyword} from "../../core/keyword.js";

// The size across an x axis of a label of width w and height h, rotated: its height when level.
const acrossX = (w, h, r) => Math.abs(w * Math.sin(r)) + h * Math.abs(Math.cos(r));

// The size across a y axis of a label of width w and height h, rotated: its width when level.
const acrossY = (w, h, r) => Math.abs(w * Math.cos(r)) + h * Math.abs(Math.sin(r));

// The tick labels of an x axis, rotated by tickRotate degrees like Plot's bottom axis: below 10°,
// they turn around their center; from 10° on, they end at their tick if turned counterclockwise and
// start there if turned clockwise, centered on it, with 4·cos θ more padding so that the centered
// line clears the axis. A top axis mirrors this. Returns the text options and the extra padding.
function rotatedX(degrees, top) {
  const radians = (degrees * Math.PI) / 180;
  if (Math.abs(degrees) < 10) {
    return [{textAlign: "center", textBaseline: top ? "bottom" : "top", ...(degrees && {rotate: radians})}, 0];
  }
  const end = top ? degrees > 0 : degrees < 0;
  return [{textAlign: end ? "end" : "start", textBaseline: "middle", rotate: radians}, 4 * Math.cos(radians)];
}

// The tick labels of a y axis, rotated by tickRotate degrees like Plot's left axis: steeper than
// 60°, they're centered on their tick, left of the axis, such as -90 reading bottom to top, with
// 4·cos θ more padding. A right axis mirrors this. Returns the text options and the extra padding.
function rotatedY(degrees, right) {
  const radians = (degrees * Math.PI) / 180;
  if (Math.abs(degrees) <= 60) {
    return [{textAlign: right ? "start" : "end", textBaseline: "middle", ...(degrees && {rotate: radians})}, 0];
  }
  const textBaseline = degrees < 0 === !right ? "bottom" : "top";
  return [{textAlign: "center", textBaseline, rotate: radians}, 4 * Math.cos(radians)];
}

// How an axis on a side lays out its ticks along a range, with the options of its axis: their
// count, values and format, how their labels turn, and how far the axis reaches across, its tick
// marks and labels, measured like Plot's text, by the widths of their characters. cm.axisX and
// cm.axisY draw what it lays out, and the margins of cm.plane measure it, so that they agree.
function axisLayout(record, options, side, axis, range) {
  const {tickSize = 6, tickPadding = 3, tickRotate = 0} = options;
  const isX = axis === "x";
  const scale = scaleOf(record);
  const [lo, hi] = extentOf(range);
  const count = countOf(options, hi - lo, isX ? 80 : 35);
  const ticks = ticksOf(scale, options, count);
  const format = formatOf(scale, options, count);
  const radians = (tickRotate * Math.PI) / 180;
  const [rotate, pad] = isX ? rotatedX(tickRotate, side === "top") : rotatedY(tickRotate, side === "right");
  const across = isX ? acrossX : acrossY;
  const reach = reachOf(ticks.map(format), {tickSize, tickPadding, radians, pad, across});
  return {scale, count, ticks, format, radians, rotate, pad, reach};
}

// What an axis on a side draws past the plot, as it lays out: how far it reaches across the axis,
// its offset, tick marks and labels, and how far its tick labels reach past the start and the end
// of the axis, such as half the last label of x past the right of the plot, or a label of y turned
// by -45° and ending at its tick, which reaches down from it.
function extent(record, options, side, axis) {
  const isX = axis === "x";
  const {scale, ticks, format, radians, rotate, reach} = axisLayout(record, options, side, axis, record.range);
  // Past the plot by an offset given, unless the axes stand at the categories of the other position.
  const offset = (isX ? record.byY : record.byX) ? 0 : (options.offset ?? 0);
  // Along the axis, a label spans its box turned around its anchor at its tick.
  const [lo, hi] = extentOf(record.range);
  const P = positionOf(scale);
  let [start, end] = [0, 0];
  for (const d of ticks) {
    const label = `${format(d) ?? ""}`;
    if (label === "") continue;
    const [x0, x1, y0, y1] = boxOf(widthOf(label), textHeight(), radians, rotate.textAlign, rotate.textBaseline);
    const [a, b] = isX ? [x0, x1] : [y0, y1];
    start = Math.max(start, lo - (P(d) + a));
    end = Math.max(end, P(d) + b - hi);
  }
  return {reach: offset + reach, start, end};
}

export function extentX(x, options = {}, side = "bottom") {
  return extent(x, options, side, "x");
}

export function extentY(y, options = {}, side = "left") {
  return extent(y, options, side, "y");
}

// Whether the title of an axis of y is turned to read along it: at its middle, or at its top under
// a legend at the top of the chart, which leaves the top to the legend.
// Whether the title of y is turned to read along its axis: at its middle, or at its top under a
// legend at the top of the chart. On a renderer that can't turn text, upright, such as the terminal,
// whose characters stand in cells, it's level, at the top unless at the bottom.
export function turnedY(labelAnchor, topLegend, upright = false) {
  return !upright && (labelAnchor === "center" || (labelAnchor === "top" && topLegend));
}

// What the axes of a chart draw past its frame at the top and on the right, by the guides of its
// context, with their titles, for the legends of a grid of cells nested in it, which go past them.
// Like Plot's, only the first side of an axis has a title: a title of x over a top axis, a level
// title of y at the top, in the row of the title of x, and a title of y turned past a right axis.
// A nested chart draws no titles.
export function outerReach(scales, guides, frame) {
  const {x, y} = scales;
  const titled = (record, axis, options, turned) =>
    !frame?.nested && labelOf(record, scaleOf(record), axis, options, turned) != null;
  const anchorsX = (x && guides?.x?.anchors) || [];
  const anchorsY = (y && guides?.y?.anchors) || [];
  const reachX = anchorsX.includes("top") ? extentX(x, guides.x, "top").reach : 0;
  let top = reachX;
  if (anchorsX[0] === "top" && titled(x, "x", guides.x)) top += titleRoom();
  let right = anchorsY.includes("right") ? extentY(y, guides.y, "right").reach : 0;
  if (anchorsY.length) {
    const {labelAnchor = scaleOf(y).ticks ? "top" : "center"} = guides.y;
    const turned = turnedY(labelAnchor, hasTopLegend(guides, scales), guides.y.upright);
    if (turned && anchorsY[0] === "right" && titled(y, "y", guides.y, true)) right += titleRoom();
    if (!turned && labelAnchor !== "bottom" && titled(y, "y", guides.y)) {
      const past = reachX || halfLabel();
      top = Math.max(top, past + titleRoom());
    }
  }
  return {top, right};
}

// The positions of an axis, following a grid of cells nested in its chart, if it was scaled to keep
// room at its edges, such as for the legends of facets; see gridFrames.
function warped(record, position) {
  const {warp} = record;
  return warp ? (d) => warp(position(d)) : position;
}

// The range of a recorded position scale, following a grid of cells nested in its chart, if it was
// scaled; see gridFrames.
function rangeOf({range, warp}) {
  return warp ? range.map(warp) : range;
}

function extentOf(range) {
  return [Math.min(...range), Math.max(...range)];
}

// The axes of a position by the categories of the other, such as the dimensions of parallel
// coordinates: one per category, at its position along the other, with its own ticks, as records
// gives them by category, on the left of a vertical axis or under a horizontal one, along a line
// across the frame; without grid lines, which would cross the other axes, nor titles, as the
// categories are.
function axesBy(flow, records, other, options, axis) {
  const {tickSize = 6, tickPadding = 3, tickRotate = 0, layer} = options;
  if (layer === "grid") return;
  const stroke = "currentColor";
  // A color given colors the tick marks and their labels, as of the other axes; the spines keep the
  // color of the grid. An offset doesn't apply: the axes stand at their categories.
  const [color, tint] = colorOf(options);
  // Each axis stands at its category, as its rows are placed: by the scales as they are, not
  // following a grid nested in the chart, as its ticks and range don't.
  const atOf = positionOf(scaleOf(other));
  for (const [category, record] of records) {
    const at = atOf(category);
    const scale = scaleOf(record);
    const [lo, hi] = extentOf(record.range);
    const count = countOf(options, hi - lo, axis === "y" ? 35 : 80);
    const ticks = ticksOf(scale, options, count);
    const P = positionOf(scale);
    const format = formatOf(scale, options, count);
    if (axis === "y") {
      const [rotate, pad] = rotatedY(tickRotate, false);
      flow.datum(category).append(link, {x: at, x1: at, y: lo, y1: hi, stroke, strokeOpacity: 0.3});
      flow.data(ticks).append(link, {key, x: at, x1: at - tickSize, y: P, y1: P, stroke: color});
      const x = at - tickSize - tickPadding - pad;
      flow.data(ticks).append(text, {key, ...font, ...tint, text: format, x, y: P, ...rotate});
    } else {
      const [rotate, pad] = rotatedX(tickRotate, false);
      flow.datum(category).append(link, {x: lo, x1: hi, y: at, y1: at, stroke, strokeOpacity: 0.3});
      flow.data(ticks).append(link, {key, x: P, x1: P, y: at, y1: at + tickSize, stroke: color});
      const y = at + tickSize + tickPadding + pad;
      flow.data(ticks).append(text, {key, ...font, ...tint, text: format, x: P, y, ...rotate});
    }
  }
}

// Draws the x axis of the scales recorded by cm.plane, at the bottom of the chart, like Plot, or at
// the top with anchor "top"; or the angle axis of cm.polar. Its options default to the guides of the
// plane, such as {x: {axis: "top", grid: true}}; cm.plane draws it implicitly, and an axis added
// explicitly over the same contexts replaces the implicit one.
export const axisX = mark((flow, value, {scales = {}, frame, titles, guides, options = {}} = {}) => {
  options = axisOptions(flow, guides, "x", options, [axis, axisX]);
  if (!options) return;
  const {x, y} = scales;
  if (!x || frame?.empty) return; // like Plot, a facet without rows has no axes
  if (frame?.type === "polar") return polarAxisX(flow, frame, x, options, titles);
  if (x.byY && y) return axesBy(flow, x.byY, y, options, "x");
  const {tickSize = 6, tickPadding = 3, grid = false, layer} = options;
  const anchor = maybeKeyword(options.anchor, "anchor", ["bottom", "top"]) ?? "bottom";
  const {height} = flow.renderer()._props;
  // Its range, its ticks and its title follow a grid nested in the chart, if it was scaled.
  const [left, right] = extentOf(rangeOf(x));
  const [top, bottom] = frame ? [frame.top, frame.bottom] : y ? extentOf(rangeOf(y)) : [0, height];
  const {scale, ticks, format, rotate: rotateX, pad: padX, reach} = axisLayout(x, options, anchor, "x", rangeOf(x));
  const X = warped(x, positionOf(scale));
  const stroke = "currentColor";
  // Past the plot by an offset given, and in a color given, as an axis of y.
  const offset = options.offset ?? 0;
  const [color, tint] = colorOf(options);
  if (grid && layer !== "axis")
    flow.data(ticks).append(link, {key, x: X, x1: X, y: top, y1: bottom, stroke, strokeOpacity: 0.1});
  // In facets, only the cells along the anchor label x; nested charts leave titles to the outer chart.
  // An implicit axis draws its grid and the rest in two layers, under and over the shapes.
  if (layer === "grid" || (frame?.edges && !frame.edges[anchor])) return;
  const isTop = anchor === "top";
  // The edge may be moved in to a grid of cells nested in the chart, past their legends; see gridFrames.
  const [edge, k] = isTop ? [(x.edges?.top ?? top) - offset, -1] : [bottom + offset, 1];
  flow.data(ticks).append(link, {key, x: X, x1: X, y: edge, y1: edge + k * tickSize, stroke: color});
  flow.data(ticks).append(text, {
    key,
    ...font,
    ...tint,
    text: format,
    x: X,
    y: edge + k * (tickSize + tickPadding + padX),
    ...rotateX,
  });
  const label = labelOf(x, scale, "x", options);
  if (label == null || frame?.nested) return;
  // The title is part of the axis: past the farthest of what it draws, its tick labels, else its
  // tick marks, else the plot, by a constant gap, under a bottom axis or over a top one. Like Plot's,
  // it's at the right end of the axis by default, with its arrow, or at the middle of a discrete
  // axis; with labelAnchor, it's at its left or right end, or its middle. The margins of cm.plane
  // fit what its axes draw, measured with extentX; an axis added explicitly with other options, or
  // one drawn by a nested chart, needs a margin given to cm.plane.
  const labelAnchor =
    maybeKeyword(options.labelAnchor, "labelAnchor", ["left", "center", "right"]) ?? (scale.ticks ? "right" : "center");
  const center = labelAnchor === "center";
  flow.datum(label).append(text, {
    ...font,
    ...tint,
    text: label,
    x: center ? (left + right) / 2 : labelAnchor === "left" ? left : right,
    y: edge + k * (reach + titleGap),
    textAlign: center ? "center" : labelAnchor === "left" ? "start" : "end",
    textBaseline: isTop ? "bottom" : "top",
  });
});

// Draws the y axis of the scales recorded by cm.plane, on the left of the chart, like Plot, or on
// the right with anchor "right"; or the radius axis of cm.polar. Like cm.axisX, its options default
// to the guides of the plane, and an axis added explicitly replaces the implicit one.
export const axisY = mark((flow, value, {scales = {}, frame, titles, guides, options = {}} = {}) => {
  options = axisOptions(flow, guides, "y", options, [axis, axisY]);
  if (!options) return;
  const {x, y} = scales;
  if (!y || frame?.empty) return;
  // The spokes of the angle axis's grid, if drawn, are the spines of the radius axes by its categories.
  if (frame?.type === "polar") return polarAxisY(flow, frame, y, options, titles, x, Boolean(guides?.x?.grid));
  if (y.byX && x) return axesBy(flow, y.byX, x, options, "y");
  const {tickSize = 6, tickPadding = 3, grid = false, layer} = options;
  const anchor = maybeKeyword(options.anchor, "anchor", ["left", "right"]) ?? "left";
  // Past the axes before it on its side, if it's stacked with others, and by an offset given.
  const offset = (options.offsets?.[anchor] ?? 0) + (options.offset ?? 0);
  // A color given colors the tick marks, their labels and the title, such as the line of the scale.
  const [color, tint] = colorOf(options);
  const {width} = flow.renderer()._props;
  const [left, right] = frame ? [frame.left, frame.right] : x ? extentOf(rangeOf(x)) : [0, width];
  const [top, bottom] = extentOf(rangeOf(y));
  const {scale, ticks, format, rotate: rotateY, pad: padY, reach} = axisLayout(y, options, anchor, "y", rangeOf(y));
  const Y = warped(y, positionOf(scale));
  const stroke = "currentColor";
  if (grid && layer !== "axis")
    flow.data(ticks).append(link, {key, x: left, x1: right, y: Y, y1: Y, stroke, strokeOpacity: 0.1});
  // In facets, only the cells along the anchor label y; nested charts leave titles to the outer chart.
  // An implicit axis draws its grid and the rest in two layers, under and over the shapes.
  if (layer === "grid" || (frame?.edges && !frame.edges[anchor])) return;
  const isRight = anchor === "right";
  const [edge, k] = isRight ? [(y.edges?.right ?? right) + offset, 1] : [left - offset, -1];
  flow.data(ticks).append(link, {key, x: edge, x1: edge + k * tickSize, y: Y, y1: Y, stroke: color});
  flow.data(ticks).append(text, {
    key,
    ...font,
    ...tint,
    text: format,
    x: edge + k * (tickSize + tickPadding + padY),
    y: Y,
    ...rotateY,
  });
  // The title is part of the axis, a constant gap past what it draws. Like Plot's labelAnchor, it's
  // level at the top of the axis, the default of a continuous scale, or at its bottom, starting 3px
  // from the left edge of the chart on a left axis, or ending 3px from its right edge on a right
  // one, like Plot's, which aligns it with the edge of the margin, with an arrow along the axis; or
  // turned to read along it at its middle, the default of a discrete scale, past its tick labels,
  // else its tick marks, else the plot. The margins of cm.plane fit it, as for x. Under a legend at
  // the top of the chart, a title at the top is turned too, ending at the top of the axis, so that it
  // leaves the top to the legend.
  const labelAnchor =
    maybeKeyword(options.labelAnchor, "labelAnchor", ["top", "center", "bottom"]) ?? (scale.ticks ? "top" : "center");
  const turn = turnedY(labelAnchor, hasTopLegend(guides, scales), flow.renderer()._props.upright);
  const label = labelOf(y, scale, "y", options, turn);
  if (label == null || frame?.nested) return;
  if (!turn) {
    // Over the top or under the bottom of the axis, past the half of a tick label that may reach
    // past it, or past the tick labels of an axis of x on that side, in the row of its title.
    const isBottom = labelAnchor === "bottom";
    const side = isBottom ? "bottom" : "top";
    const past = x && guides?.x?.anchors?.includes(side) ? extentX(x, guides.x, side).reach : halfLabel();
    flow.datum(label).append(text, {
      ...font,
      ...tint,
      text: label,
      x: isRight ? width - 3 : 3,
      // At the top, in the row of the title of x, which may move in to a grid nested in the chart.
      y: isBottom ? bottom + past + titleGap : (x?.edges?.top ?? top) - past - titleGap,
      textAlign: isRight ? "end" : "start",
      textBaseline: isBottom ? "top" : "bottom",
    });
    return;
  }
  const [labelY, textAlign] = labelAnchor === "top" ? [top, "end"] : [(top + bottom) / 2, "center"];
  flow.datum(label).append(text, {
    ...font,
    ...tint,
    text: label,
    x: edge + k * (reach + titleGap),
    y: labelY,
    rotate: -Math.PI / 2,
    textAlign,
    // Turned a quarter counterclockwise, the text sits left of its point, or right of it.
    textBaseline: isRight ? "top" : "bottom",
  });
});

// Whether a chart draws a legend at its top, from its guides, for a scale it has.
function hasTopLegend(guides, scales) {
  return Object.entries(guides?.legends ?? {}).some(([key, {anchor}]) => anchor !== "right" && scales[key]);
}

// Draws both axes. The options x and y are the options of each axis, or false to skip it; the
// other options apply to both.
export const axis = mark((flow, value, {options = {}, ...context} = {}) => {
  const {x = {}, y = {}, ...shared} = options;
  if (x !== false) axisX(flow, value, {...context, options: {...shared, ...x}});
  if (y !== false) axisY(flow, value, {...context, options: {...shared, ...y}});
});
