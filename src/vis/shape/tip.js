import {InternMap} from "d3-array";
import {shape} from "../../core/shape/define.js";
import {link} from "../../core/shape/link.js";
import {path} from "../../core/shape/path.js";
import {rect} from "../../core/shape/rect.js";
import {text} from "../../core/shape/text.js";
import {font} from "../font.js";
import {isPolar} from "../interaction/polar.js";
import {originOf, polarPoint} from "../transform/scales.js";
import {widthOf} from "./axisUtils.js";
import {keyword} from "../../core/keyword.js";

// Like Plot's tips: the padding inside the box, the size of the pointer to the row, the height of a
// line of text, the side of a swatch and the gap after it, and how much wider a bold text is.
const padding = 8;
const pointer = 6;
const lineHeight = Math.round(font.fontSize * 1.2);
const swatchSize = 8;
const swatchGap = 4;
const bold = 1.1;

// A tip follows the rows it describes at once, even in a flow with transitions, which animate the
// marks: what it draws updates, enters and exits without a duration.
const immediate = {duration: 0, enter: {duration: 0}, exit: {duration: 0}};

// The channels shown by default: the positions and the series of a row, as in the data, by the
// accessors cm.encode recorded, labeled like their scales.
const defaults = ["x", "y", "z", "fill", "stroke", "r"];

// Like Plot, numbers in the format of en-US, and dates in ISO 8601, as days at midnight in UTC.
function formatDefault(value) {
  if (value instanceof Date) {
    const iso = value.toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso.replace(".000Z", "Z");
  }
  if (typeof value === "number") return value.toLocaleString("en-US");
  return `${value}`;
}

// The format of a value labeled label: format, if it's a function, else the format of that label.
function formatOf(format, label) {
  const f = typeof format === "function" ? format : format?.[label];
  return f ?? formatDefault;
}

// A row as the options of a shape see it, with its bound channels and its datum.
function rowOf(value, group, i) {
  const row = {};
  for (const key in value) row[key] = Array.isArray(value[key]) ? value[key][i] : value[key];
  row.datum = group[i];
  return row;
}

// The labels and values shown for a row: the channels given, by label, as fields of its datum or
// functions of the row, else the defaults its flow encoded.
function channelsOf(channels, accessors, scales) {
  if (channels) {
    return Object.entries(channels).map(([label, channel]) => [
      label,
      typeof channel === "function" ? channel : (row) => row.datum?.[channel],
    ]);
  }
  const seen = new Set();
  const entries = [];
  for (const key of defaults) {
    if (!accessors[key]) continue;
    const label = scales[key]?.label ?? key;
    if (seen.has(label)) continue;
    seen.add(label);
    entries.push([label, (row) => accessors[key](row.datum)]);
  }
  return entries;
}

// The point of a row, the middle of its extents, as cm.nearestX picks it.
function pointOf({x: X = [], x1: X1, y: Y = [], y1: Y1}, i) {
  return [X1 ? (X[i] + X1[i]) / 2 : (X[i] ?? 0), Y1 ? (Y[i] + Y1[i]) / 2 : (Y[i] ?? 0)];
}

// The middle of the extents of rows along a position, such as of grouped bars, which share a value
// of x in the data, each at its own place on the screen.
function middleOf(value, I, key) {
  const P = value[key] ?? [];
  const P1 = value[`${key}1`] ?? P;
  let min = Infinity;
  let max = -Infinity;
  for (const i of I) {
    for (const p of [P[i] ?? 0, P1[i] ?? 0]) {
      if (p < min) min = p;
      if (p > max) max = p;
    }
  }
  return (min + max) / 2;
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// A box of width w and height h pointing at the point px, py: above it if it fits there, else below
// it if it fits there, else on the side with more room; centered on it; and moved inward to fit the
// bounds, with the pointer following the point.
function pointed([px, py], w, h, [x0, x1, y0, y1]) {
  const bx = clamp(px - w / 2, x0, Math.max(x0, x1 - w));
  const roomAbove = py - pointer - y0;
  const roomBelow = y1 - py - pointer;
  const above = h <= roomAbove || (h > roomBelow && roomAbove >= roomBelow);
  const by = clamp(above ? py - pointer - h : py + pointer, y0, Math.max(y0, y1 - h));
  const ax = clamp(px, bx + pointer, bx + w - pointer);
  const d = above
    ? `M${bx},${by}H${bx + w}V${by + h}H${ax + pointer}L${px},${py}L${ax - pointer},${by + h}H${bx}Z`
    : `M${bx},${by}H${ax - pointer}L${px},${py}L${ax + pointer},${by}H${bx + w}V${by + h}H${bx}Z`;
  return {bx, by, d};
}

// A box of width w and height h outside a spoke or a ring of a polar frame, where rows share an
// angle or a radius p: radially outward from the outer end of the spoke, or from the point of the ring
// at the start angle, so that the wedges stay in view, such as above the frame for a spoke at 12
// o'clock; kept in the bounds.
function besidePolar(p, w, h, [x0, x1, y0, y1], frame, axis) {
  const {outerRadius, startAngle = 0} = frame;
  const a = axis === "x" ? p : startAngle;
  const [ax, ay] = polarPoint(frame, axis === "x" ? outerRadius : p, a);
  const [ux, uy] = [Math.sin(a), -Math.cos(a)];
  // The center of the box, past the anchor by the pointer and half the box along the direction.
  const k = pointer + (Math.abs(ux) * w) / 2 + (Math.abs(uy) * h) / 2;
  const bx = clamp(ax + ux * k - w / 2, x0, Math.max(x0, x1 - w));
  const by = clamp(ay + uy * k - h / 2, y0, Math.max(y0, y1 - h));
  return {bx, by, d: `M${bx},${by}H${bx + w}V${by + h}H${bx}Z`};
}

// The ring of a polar frame at a radius r, from its start angle to its end angle: a circle for a
// full turn, else the arc of the frame's sector.
function ringOf({cx, cy, startAngle = 0, endAngle = 2 * Math.PI}, r) {
  if (endAngle - startAngle >= 2 * Math.PI - 1e-9) {
    return `M${cx - r},${cy}A${r},${r} 0 1 0 ${cx + r},${cy}A${r},${r} 0 1 0 ${cx - r},${cy}Z`;
  }
  const [sx, sy] = polarPoint({cx, cy}, r, startAngle);
  const [ex, ey] = polarPoint({cx, cy}, r, endAngle);
  return `M${sx},${sy}A${r},${r} 0 ${endAngle - startAngle > Math.PI ? 1 : 0} 1 ${ex},${ey}`;
}

// A box of width w and height h beside the position p along an axis, x or y: for x, on its right,
// else on its left if there's no room on the right, and along y at the top of the frame, in its
// middle or at its bottom, by anchor; for y, under it, else above it, and along x at the left of the
// frame, in its middle or at its right; kept in the bounds.
function beside(p, w, h, [x0, x1, y0, y1], {top, right, bottom, left}, axis, anchor) {
  const along = (start, end, size, min, max) => {
    const v =
      anchor === "middle"
        ? (start + end) / 2 - size / 2
        : anchor === "bottom" || anchor === "right"
          ? end - size
          : start;
    return clamp(v, min, Math.max(min, max - size));
  };
  const after = (size, max, min) => (p + pointer + size <= max ? p + pointer : Math.max(min, p - pointer - size));
  const bx = axis === "x" ? after(w, x1, x0) : along(left, right, w, x0, x1);
  const by = axis === "x" ? along(top, bottom, h, y0, y1) : after(h, y1, y0);
  return {bx, by, d: `M${bx},${by}H${bx + w}V${by + h}H${bx}Z`};
}

// Like Plot's tip, a box describing each row drawn, such as the rows a selection chooses with
// filter: a title, if given, as a field of the datum or a function of the row, then a line for each
// channel, its label and its value, formatted by format, a function or one by label. The channels
// are given by label, as fields or functions of the row, such as {Date: "date"}, else they're the
// positions and the series that the flow encoded. A box points at its row, above it, else below it,
// moving inward at the edges. With shared, "x" or true, a box describes every row at the same x, such
// as the series of a multi-line chart at the date hovered: titled by the x, it has a line per series,
// its swatch, its label and its value, y unless given as value, in the order of the series scale;
// it's beside the x, at the top of the frame, in its middle or at its bottom, by anchor, and with
// rule, a rule across the frame marks the x. With shared "y", such as for vertical lines, the same
// along y: titled by the y, with the values of x, under or above the y, at the left of the frame, in
// its middle or at its right. In cm.polar, a box points at the middle of its row, such as of a
// slice, and a shared box is outside the spoke at the angle shared, or with shared "y", outside the
// ring at the radius shared; the rule is that spoke or ring, an arc in a sector, and anchor doesn't
// apply.
function drawTip(flow, value, {frame, scales = {}, group, index, accessors = {}, options = {}} = {}) {
  const I = flow._data;
  if (!I.length) return;
  const {channels, format, rule} = options;
  const shared = typeof options.shared === "string" ? keyword(options.shared, "shared", ["x", "y"]) : options.shared;
  const axis = shared === "y" ? "y" : "x";
  const other = axis === "x" ? "y" : "x";
  const anchors = axis === "x" ? ["top", "middle", "bottom"] : ["left", "middle", "right"];
  const anchor = options.anchor === undefined ? anchors[0] : keyword(options.anchor, "anchor", anchors);
  const renderer = flow.renderer();
  const [ox, oy] = originOf(flow._parent, index);
  const {width, height} = renderer._props;
  const bounds = [-ox, width - ox, -oy, height - oy];
  const {top = 0, right = width, bottom = height, left = 0} = frame ?? {};
  const polar = isPolar(frame) ? frame : null;
  // The point of a row on the screen: in a polar frame, at its middle angle and radius.
  const screen = (i) => {
    const [x, y] = pointOf(value, i);
    return polar ? polarPoint(polar, y, x) : [x, y];
  };
  const rings = [];
  const boxes = [];
  const texts = [];
  const swatches = [];
  const rules = [];
  const line = (k, by) => by + padding + k * lineHeight + (lineHeight - font.fontSize) / 2;
  const boxHeight = (n) => n * lineHeight + 2 * padding - (lineHeight - font.fontSize);
  // A title given is formatted like the values, by the format of its field, if it names one, such as
  // a date; else the title of a shared box is the position shared, formatted by its label.
  const title = (i, label, v) => {
    if (options.title !== undefined) {
      const t = value.title?.[i];
      return t == null ? t : formatOf(format, typeof options.title === "string" ? options.title : "title")(t);
    }
    return v === undefined ? undefined : formatOf(format, label)(v);
  };

  if (!shared) {
    const entries = channelsOf(channels, accessors, scales);
    for (const i of I) {
      const row = rowOf(value, group, i);
      const heading = title(i);
      const lines = entries.map(([label, get]) => [label, formatOf(format, label)(get(row))]);
      const w =
        2 * padding +
        Math.max(
          heading == null ? 0 : widthOf(heading) * bold,
          ...lines.map(([label, v]) => widthOf(`${label} `) + widthOf(v) * bold),
        );
      const n = lines.length + (heading == null ? 0 : 1);
      const h = boxHeight(n);
      const {bx, by, d} = pointed(screen(i), w, h, bounds);
      boxes.push({d});
      let k = 0;
      if (heading != null) texts.push({text: `${heading}`, x: bx + padding, y: line(k++, by), fontWeight: "bold"});
      for (const [label, v] of lines) {
        const y = line(k++, by);
        texts.push({text: label, x: bx + padding, y});
        texts.push({text: v, x: bx + padding + widthOf(`${label} `), y, fontWeight: "bold"});
      }
    }
  } else {
    // The rows at each position along the axis shared, by its value in the data, else on the screen.
    const P = accessors[axis];
    const along = axis === "x" ? 0 : 1;
    const at = new InternMap();
    for (const i of I) {
      const key = P ? P(group[i]) : pointOf(value, i)[along];
      at.get(key)?.push(i) ?? at.set(key, [i]);
    }
    const seriesKey = ["z", "fill", "stroke"].find((key) => accessors[key]);
    const series = seriesKey ? accessors[seriesKey] : null;
    const domain = seriesKey ? scales[seriesKey]?.domain : undefined;
    const order = domain ? new InternMap(domain.map((d, i) => [d, i])) : null;
    const valueLabel = typeof options.value === "string" ? options.value : (scales[other]?.label ?? other);
    const formatValue = formatOf(format, valueLabel);
    const axisLabel = scales[axis]?.label ?? axis;
    for (const [position, rows] of at) {
      const sorted = order
        ? rows.slice().sort((a, b) => rankOf(order, series(group[a])) - rankOf(order, series(group[b])))
        : rows;
      const heading = title(sorted[0], axisLabel, P ? position : undefined);
      const lines = sorted.map((i) => {
        const v = options.value !== undefined ? value.value?.[i] : accessors[other]?.(group[i]);
        return {
          color: value.fill?.[i] ?? value.stroke?.[i] ?? "currentColor",
          label: series ? formatDefault(series(group[i])) : "",
          text: formatValue(v),
        };
      });
      const labelWidth = Math.max(0, ...lines.map(({label}) => widthOf(label)));
      const valueWidth = Math.max(0, ...lines.map(({text}) => widthOf(text) * bold));
      const w =
        2 * padding +
        Math.max(heading == null ? 0 : widthOf(heading) * bold, swatchSize + swatchGap + labelWidth + 12 + valueWidth);
      const n = lines.length + (heading == null ? 0 : 1);
      const h = boxHeight(n);
      const p = middleOf(value, sorted, axis);
      const {bx, by, d} = polar
        ? besidePolar(p, w, h, bounds, polar, axis)
        : beside(p, w, h, bounds, {top, right, bottom, left}, axis, anchor);
      if (rule && polar && axis === "x") {
        const [x, y] = polarPoint(polar, polar.innerRadius, p);
        const [x1, y1] = polarPoint(polar, polar.outerRadius, p);
        rules.push({x, y, x1, y1});
      } else if (rule && polar) {
        rings.push(ringOf(polar, p));
      } else if (rule) {
        rules.push(axis === "x" ? {x: p, y: top, x1: p, y1: bottom} : {x: left, y: p, x1: right, y1: p});
      }
      boxes.push({d});
      let k = 0;
      if (heading != null) texts.push({text: `${heading}`, x: bx + padding, y: line(k++, by), fontWeight: "bold"});
      for (const {color, label, text} of lines) {
        const y = line(k++, by);
        swatches.push({x: bx + padding, y: y + (font.fontSize - swatchSize) / 2, fill: color});
        texts.push({text: label, x: bx + padding + swatchSize + swatchGap, y});
        texts.push({text, x: bx + w - padding, y, fontWeight: "bold", textAlign: "end"});
      }
    }
  }

  flow.data(rules).append(link, {
    x: (d) => d.x,
    y: (d) => d.y,
    x1: (d) => d.x1,
    y1: (d) => d.y1,
    stroke: "currentColor",
    strokeOpacity: 0.5,
    ...immediate,
  });
  flow.data(rings).append(path, {
    d: (d) => d,
    fill: "none",
    stroke: "currentColor",
    strokeOpacity: 0.5,
    ...immediate,
  });
  flow.data(boxes).append(path, {d: (d) => d.d, fill: "white", stroke: "currentColor", strokeWidth: 1, ...immediate});
  flow.data(swatches).append(rect, {
    x: (d) => d.x,
    y: (d) => d.y,
    width: swatchSize,
    height: swatchSize,
    fill: (d) => d.fill,
    ...immediate,
  });
  flow.data(texts).append(text, {
    ...font,
    text: (d) => d.text,
    x: (d) => d.x,
    y: (d) => d.y,
    fontWeight: (d) => d.fontWeight ?? "normal",
    textAlign: (d) => d.textAlign ?? "start",
    textBaseline: "top",
    ...immediate,
  });
}

// The rank of a series in the order of its scale; the others last.
function rankOf(order, value) {
  return order.get(value) ?? Infinity;
}

// A tip is drawn over everything, such as the marks and axes of its chart, and of the charts it's
// nested in, such as the labels of facets.
export const tip = shape(drawTip, {overlay: true});
