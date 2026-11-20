import {link} from "../../core/shape/link.js";
import {path} from "../../core/shape/path.js";
import {text} from "../../core/shape/text.js";
import {alignOf, countOf, font, formatOf, key, positionOf, scaleOf, ticksOf, widthOf} from "./axisUtils.js";

const stroke = "currentColor";

// The color of an axis given, if any, of its tick marks, as stroke, and its labels and title, as
// fill, such as the color of the line of its scale; its grid keeps the current color. An offset
// doesn't apply: polar axes stand on their rings and spokes.
function colorOf({color}) {
  return color === undefined ? [stroke, {}] : [color, {fill: color}];
}

// The point at the radius r and the angle a of a polar frame, clockwise from 12 o'clock.
function pointOf({cx, cy}, r, a) {
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

// A ring of radius r around (0, 0), drawn as a path so that it's only stroked.
function ringOf(r) {
  return `M${r},0A${r},${r},0,1,1,${-r},0A${r},${r},0,1,1,${r},0Z`;
}

// The title of a polar axis: the label option of the axis, else the label given to its scale in
// cm.polar's scales, recorded in titles, null for none; not in nested charts, which leave titles
// to the outer chart.
function titleOf(frame, titles = {}, axis, {label}) {
  if (frame.nested) return null;
  return label !== undefined ? label : (titles[axis] ?? null);
}

// The ticks of the angle axis of a polar frame on the ring of its anchor, with how they're placed:
// the radius of the ring, the direction of the ticks, out of the chart or into its hole, the
// count of ticks, and the angle of each.
function angleTicks(frame, x, options) {
  const {innerRadius, outerRadius, startAngle, endAngle} = frame;
  const {anchor = innerRadius > 0 ? "inner" : "outer"} = options;
  const scale = scaleOf(x);
  const [r, k] = anchor === "inner" ? [innerRadius, -1] : [outerRadius, 1];
  // One tick per 80px along the circle where the ticks are, such as the edge of the hole.
  const count = countOf(options, Math.abs(endAngle - startAngle) * r, 80);
  const A = positionOf(scale);
  // A tick on the same ray as one before, such as the end of a full turn where it starts, is dropped,
  // and the first is kept, such as the first category of a reversed angle, at the end of the turn.
  const turn = 2 * Math.PI;
  const rays = [];
  const ticks = ticksOf(scale, options, count).filter((d) => {
    const a = ((A(d) % turn) + turn) % turn;
    if (rays.some((b) => Math.abs(a - b) < 1e-6 || Math.abs(Math.abs(a - b) - turn) < 1e-6)) return false;
    rays.push(a);
    return true;
  });
  return {scale, r, k, count, A, ticks};
}

// The boxes of the tick labels of the angle axis of a polar frame, as polarAxisX draws them, as
// [x0, y0, x1, y1], measured like Plot's text, by the widths of their characters: for its margins.
export function polarLabelBoxes(frame, x, options = {}) {
  const {tickSize = 6, tickPadding = 3} = options;
  const {scale, r, k, count, A, ticks} = angleTicks(frame, x, options);
  const format = formatOf(scale, options, count);
  const r2 = r + k * (tickSize + tickPadding);
  return ticks.flatMap((d) => {
    const label = `${format(d) ?? ""}`;
    if (label === "") return [];
    const [px, py] = pointOf(frame, r2, A(d));
    const {textAlign, textBaseline} = alignOf(k * Math.sin(A(d)), -k * Math.cos(A(d)));
    const w = widthOf(label);
    const h = font.fontSize;
    const x0 = textAlign === "start" ? px : textAlign === "end" ? px - w : px - w / 2;
    const y0 = textBaseline === "top" ? py : textBaseline === "bottom" ? py - h : py - h / 2;
    return [[x0, y0, x0 + w, y0 + h]];
  });
}

// The angle axis of cm.polar. The ticks point into the hole, as in D3's radial stacked bar chart,
// or out of the chart, as in GoFish's donut chart. The anchor is inner if there's a hole. Its
// title is at the bottom right, like a plane's x axis.
export function polarAxisX(flow, frame, x, options, titles) {
  const {innerRadius, outerRadius} = frame;
  const {tickSize = 6, tickPadding = 3, grid = false, layer} = options;
  const {scale, r, k, count, A, ticks} = angleTicks(frame, x, options);
  const at = (radius, i) => pointOf(frame, radius, A(ticks[i]));
  if (grid && layer !== "axis") {
    const spoke = (radius, j) => (d, i) => at(radius, i)[j];
    flow.data(ticks).append(link, {
      key,
      x: spoke(innerRadius, 0),
      y: spoke(innerRadius, 1),
      x1: spoke(outerRadius, 0),
      y1: spoke(outerRadius, 1),
      stroke,
      strokeOpacity: 0.1,
    });
  }
  // An implicit axis draws its grid and the rest in two layers, under and over the shapes.
  if (layer === "grid") return;
  const r1 = r + k * tickSize;
  const r2 = r + k * (tickSize + tickPadding);
  const [color, tint] = colorOf(options);
  flow.data(ticks).append(link, {
    key,
    x: (d, i) => at(r, i)[0],
    y: (d, i) => at(r, i)[1],
    x1: (d, i) => at(r1, i)[0],
    y1: (d, i) => at(r1, i)[1],
    stroke: color,
  });
  const format = formatOf(scale, options, count);
  const align = ticks.map((d) => alignOf(k * Math.sin(A(d)), -k * Math.cos(A(d))));
  flow.data(ticks).append(text, {
    key,
    ...font,
    ...tint,
    text: format,
    x: (d, i) => at(r2, i)[0],
    y: (d, i) => at(r2, i)[1],
    textAlign: (d, i) => align[i].textAlign,
    textBaseline: (d, i) => align[i].textBaseline,
  });
  const title = titleOf(frame, titles, "x", options);
  if (title == null) return;
  const {width, height} = flow.renderer()._props;
  flow.datum(title).append(text, {...font, ...tint, text: title, x: width - 3, y: height - 3, textAlign: "end"});
}

// The radius axis of cm.polar, as in D3's radial stacked bar chart: a ring per tick, and tick
// labels with a halo along the line at 12 o'clock. A tick at the baseline is skipped, as in D3.
// Like D3's, the rings are drawn by default, with grid; there are no tick marks, so tickSize and
// tickPadding don't apply. Its title is at the top left, like a plane's y axis.
export function polarAxisY(flow, frame, y, options, titles, x, spokes) {
  if (y.byX && x) return polarAxesBy(flow, frame, y.byX, x, options, spokes);
  const {cx, cy, innerRadius, outerRadius} = frame;
  const {grid = true, layer} = options;
  const scale = scaleOf(y);
  const count = countOf(options, outerRadius - innerRadius, 35);
  const R = positionOf(scale);
  const ticks = ticksOf(scale, options, count).filter((d) => R(d) > innerRadius + 1e-6);
  if (grid && layer !== "axis") {
    flow.data(ticks).append(path, {key, x: cx, y: cy, d: (d) => ringOf(R(d)), stroke, strokeOpacity: 0.1});
  }
  // An implicit axis draws its rings and its labels in two layers, under and over the shapes.
  if (layer === "grid") return;
  const format = formatOf(scale, options, count);
  const [, tint] = colorOf(options);
  const label = {
    ...font,
    ...tint,
    key,
    text: format,
    x: cx,
    y: (d) => cy - R(d),
    textAlign: "center",
    textBaseline: "middle",
  };
  flow.data(ticks).append(text, {key, ...label, fill: null, stroke: "white", strokeWidth: 3});
  flow.data(ticks).append(text, label);
  const title = titleOf(frame, titles, "y", options);
  if (title == null) return;
  flow.datum(title).append(text, {...font, ...tint, text: title, x: 3, y: 3, textAlign: "start", textBaseline: "top"});
}

// The ticks of the radius axis along the spoke of a category at the angle a, by its own record,
// with how they're placed: the direction across the spoke, a quarter turn clockwise from it, where
// the ticks point and the labels sit, the point of a tick at an offset that way, and the format.
function spokeTicks(frame, a, record, options) {
  const scale = scaleOf(record);
  const R = positionOf(scale);
  // A tick per 35px along a vertical spoke, as along y, and per 80px along a horizontal one, as
  // along x, where the labels are side by side.
  const spacing = 35 + 45 * Math.abs(Math.sin(a));
  const count = countOf(options, frame.outerRadius - frame.innerRadius, spacing);
  const ticks = ticksOf(scale, options, count).filter((d) => R(d) > frame.innerRadius + 1e-6);
  const format = formatOf(scale, options, count);
  const [ux, uy] = [Math.cos(a), Math.sin(a)];
  const at = (d, offset) => {
    const [px, py] = pointOf(frame, R(d), a);
    return [px + ux * offset, py + uy * offset];
  };
  return {ticks, format, at, align: alignOf(ux, uy)};
}

// The boxes of the tick labels of the radius axes by the categories of the angle, as polarAxesBy
// draws them, as [x0, y0, x1, y1], measured like Plot's text: for the margins, as the labels of a
// spoke at 3 or 9 o'clock reach past the disc.
export function polarSpokeBoxes(frame, records, x, options = {}) {
  const {tickSize = 4, tickPadding = 3} = options;
  return Array.from(records, ([category, record]) => {
    const {ticks, format, at, align} = spokeTicks(frame, x.apply(category), record, options);
    return ticks.flatMap((d) => {
      const label = `${format(d) ?? ""}`;
      if (label === "") return [];
      const [px, py] = at(d, tickSize + tickPadding);
      const [w, h] = [widthOf(label), font.fontSize];
      const x0 = align.textAlign === "start" ? px : align.textAlign === "end" ? px - w : px - w / 2;
      const y0 = align.textBaseline === "top" ? py : align.textBaseline === "bottom" ? py - h : py - h / 2;
      return [[x0, y0, x0 + w, y0 + h]];
    });
  }).flat();
}

// The radius axes of cm.polar by the categories of the angle, such as the spokes of a radar chart
// in their own units: one along each spoke, with its own ticks, as records gives them by category,
// marked across the spoke, with their labels beside it, over a white halo, as the labels of the
// radius axis. As the spokes have their own scales, the rings of the grid are evenly spaced, as many
// as the rings option, 4 by default, from the hole to the edge of the disc, for the eye to follow
// around them rather than to read a value. Each spoke is drawn as a line, unless the angle axis draws
// its grid, whose spokes are already there.
function polarAxesBy(flow, frame, records, x, options, spokes) {
  const {tickSize = 4, tickPadding = 3, grid = true, rings = 4, layer} = options;
  if (grid && layer !== "axis") {
    const {cx, cy, innerRadius: r0, outerRadius: r1} = frame;
    const radii = Array.from({length: rings}, (_, i) => r0 + ((r1 - r0) * (i + 1)) / rings);
    flow.data(radii).append(path, {key, x: cx, y: cy, d: ringOf, stroke, strokeOpacity: 0.1});
  }
  if (layer === "grid") return;
  const [color, tint] = colorOf(options);
  for (const [category, record] of records) {
    const a = x.apply(category);
    const {ticks, format, at, align} = spokeTicks(frame, a, record, options);
    if (!spokes) {
      const [x0, y0] = pointOf(frame, frame.innerRadius, a);
      const [x1, y1] = pointOf(frame, frame.outerRadius, a);
      flow.datum(category).append(link, {x: x0, y: y0, x1, y1, stroke, strokeOpacity: 0.3});
    }
    flow.data(ticks).append(link, {
      key,
      x: (d) => at(d, 0)[0],
      y: (d) => at(d, 0)[1],
      x1: (d) => at(d, tickSize)[0],
      y1: (d) => at(d, tickSize)[1],
      stroke: color,
    });
    const label = {
      key,
      ...font,
      ...tint,
      ...align,
      text: format,
      x: (d) => at(d, tickSize + tickPadding)[0],
      y: (d) => at(d, tickSize + tickPadding)[1],
    };
    flow.data(ticks).append(text, {...label, fill: null, stroke: "white", strokeWidth: 3});
    flow.data(ticks).append(text, label);
  }
}
