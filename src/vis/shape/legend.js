import {InternSet} from "d3-array";
import {mark} from "../../core/shape/define.js";
import {circle} from "../../core/shape/circle.js";
import {rect} from "../../core/shape/rect.js";
import {text} from "../../core/shape/text.js";
import {signal} from "../../core/signal.js";
import {register, unregister} from "../interaction/registry.js";
import {font} from "../font.js";
import {channelHints, labeled, legendsOf, originOf, resolve, scaleOf} from "../transform/scales.js";
import {formatOf, replaced, ticksOf, widthOf} from "./axisUtils.js";

// The scales that have legends, in order: colors, then radii, then opacities.
const keys = ["fill", "stroke", "r", "fillOpacity", "strokeOpacity"];

const lineHeight = 14;
const swatchSize = 10;
const rampHeight = 10;

// The items of a legend are keyed apart from the keys of marks and ticks, like ticks.
const keyOf = (key) => (d) => `legend\0${key}\0${d instanceof Date ? +d : d}`;

const title = {...font, fontWeight: "bold", textBaseline: "top"};

// A text shortened with an ellipsis to fit a width, such as a long label in a narrow margin.
function fit(value, width) {
  const string = `${value}`;
  // A text that fits exactly, as measured for a margin, isn't shortened by a rounding error.
  if (widthOf(string) <= width + 1e-6) return string;
  const characters = Array.from(string);
  let n = characters.length;
  while (n > 0 && widthOf(`${characters.slice(0, n).join("")}…`) > width) n--;
  return `${characters.slice(0, n).join("")}…`;
}

// The title of a legend, if any, shortened to fit the column.
function labelOf(scale, options, maxWidth) {
  const label = options.label !== undefined ? options.label : scale.label;
  return label == null ? label : fit(label, maxWidth);
}

// The width of the title of a legend, if any.
function titleWidth(label) {
  return label == null ? 0 : widthOf(label);
}

// A categorical color on the right: its title, then a swatch per value with its label, one per
// line, shortened to fit the column; past the height of the frame, in as few columns side by side
// as fit it, balanced, like CSS's columns, such as 13 and 13 rather than 22 and 4.
function swatches(key, scale, options, maxWidth, maxHeight = Infinity) {
  const {domain, range} = scale;
  const color = (d) => range[domain.indexOf(d) % range.length];
  const formatValue = typeof options.tickFormat === "function" ? options.tickFormat : (d) => `${d}`;
  const label = labelOf(scale, options, maxWidth);
  const top = label == null ? 0 : lineHeight;
  const fitting = Math.max(1, Math.floor((maxHeight - top) / lineHeight));
  const columns = Math.max(1, Math.ceil(domain.length / fitting));
  const rows = Math.max(1, Math.ceil(domain.length / columns));
  // The columns are as wide as their labels; if they're wider than the room, they share it, each
  // label shortened to fit its column.
  const groups = Array.from({length: Math.ceil(domain.length / rows)}, (_, i) =>
    domain.slice(i * rows, (i + 1) * rows),
  );
  const natural = groups.reduce(
    (w, column) => w + swatchSize + 4 + Math.max(...column.map((d) => widthOf(formatValue(d)))) + 12,
    -12,
  );
  const share = natural <= maxWidth + 1e-6 ? Infinity : (maxWidth - 12 * (columns - 1)) / columns;
  const format = (d) => fit(formatValue(d), share - swatchSize - 4);
  const items = [];
  let x = 0;
  for (let i = 0; i < domain.length; i += rows) {
    const column = domain.slice(i, i + rows);
    column.forEach((d, j) => items.push({d, x, y: top + j * lineHeight}));
    x += swatchSize + 4 + Math.max(...column.map((d) => widthOf(format(d)))) + 12;
  }
  return {
    width: Math.max(titleWidth(label), x - 12, 0),
    height: top + Math.min(rows, domain.length) * lineHeight,
    draw(flow, x0, y0) {
      if (label != null) flow.datum(label).append(text, {...title, text: label, x: x0, y: y0});
      const k = keyOf(key);
      // A legend whose items select, given a selection, keeps their boxes, and fades the items
      // not chosen while some are.
      const live = options.interactive;
      const faded = live && {fillOpacity: ({d}) => (live.faded(d) ? 0.3 : 1)};
      if (live) {
        for (const {d, x, y} of items) {
          const [left, top] = [x0 + x, y0 + y];
          live.boxes.push({
            key,
            d,
            left,
            right: left + swatchSize + 4 + widthOf(format(d)),
            top,
            bottom: top + lineHeight,
          });
        }
      }
      flow.data(items).append(rect, {
        key: ({d}) => k(d),
        x: ({x}) => x0 + x,
        y: ({y}) => y0 + y + 1,
        width: swatchSize,
        height: swatchSize,
        fill: ({d}) => color(d),
        ...faded,
      });
      flow.data(items).append(text, {
        ...font,
        key: ({d}) => k(d),
        text: ({d}) => format(d),
        x: ({x}) => x0 + x + swatchSize + 4,
        y: ({y}) => y0 + y,
        textBaseline: "top",
        ...faded,
      });
    },
  };
}

// A continuous color or an opacity: its title, then a ramp of slices painted through the scale, as
// the renderers have no gradients, with ticks under it, like a small axis. A scale to numbers, such
// as a log opacity, places its ticks and samples its slices through the scale itself, so that
// they share its axis; a scale to colors, such as a sequential one, is linear in its domain.
function ramp(key, scale, options, maxWidth) {
  const s = scaleOf(scale);
  const [d0, d1] = [scale.domain[0], scale.domain[scale.domain.length - 1]];
  const opacity = key.endsWith("Opacity");
  const label = labelOf(scale, options, maxWidth);
  const top = label == null ? 0 : lineHeight;
  const width = Math.max(0, Math.min(options.width ?? 240, maxWidth));
  const count = typeof options.ticks === "number" ? options.ticks : Math.max(2, width / 50);
  const ticks = ticksOf(s, options, count);
  const format = formatOf(s, options, count);
  // Ticks without a label, such as the minor ticks of a log scale, aren't drawn.
  const labeled = ticks.filter((d) => `${format(d) ?? ""}` !== "");
  const n = 64;
  const slices = Array.from({length: n}, (_, i) => i);
  // The ticks are placed through the scale itself, such as a log color, so that the ramp shares its
  // axis: a sequential scale maps to positions through its interpolator, and its slices take the
  // colors of the interpolator at their middles; another continuous scale, such as a log opacity or
  // colors of a range, maps to positions with its range, and its slices sample its domain.
  const sequential = typeof s.interpolator === "function";
  const p = sequential
    ? s.copy().interpolator((t) => t * width)
    : typeof s.invert === "function"
      ? s.copy().range([0, width])
      : null;
  const at = p ?? ((d) => ((d - d0) / (d1 - d0 || 1)) * width);
  const value = p?.invert ? (i) => p.invert(((i + 0.5) * width) / n) : (i) => d0 + ((d1 - d0) * (i + 0.5)) / n;
  const paint = sequential ? (i) => s.interpolator()((i + 0.5) / n) : (i) => s(value(i));
  // The labels at the ends are aligned inward, so that they stay within the ramp's width.
  const alignOf = (d) => (at(d) <= 0.5 ? "start" : at(d) >= width - 0.5 ? "end" : "center");
  return {
    width: Math.max(titleWidth(label), width),
    height: top + rampHeight + 4 + lineHeight,
    draw(flow, x0, y0) {
      if (label != null) flow.datum(label).append(text, {...title, text: label, x: x0, y: y0});
      flow.data(slices).append(rect, {
        key: (i) => `legend\0${key}\0slice\0${i}`,
        x: (i) => x0 + (i * width) / n,
        y: y0 + top,
        // Slices overlap the next by a pixel, so that no seam shows between them; the last doesn't,
        // so that the ramp ends within its width.
        width: (i) => width / n + (i < n - 1 ? 1 : 0),
        height: rampHeight,
        ...(opacity ? {fill: "currentColor", fillOpacity: paint} : {fill: paint}),
      });
      flow.data(labeled).append(text, {
        ...font,
        key: keyOf(key),
        text: format,
        x: (d) => x0 + at(d),
        y: y0 + top + rampHeight + 4,
        textAlign: alignOf,
        textBaseline: "top",
      });
    },
  };
}

// A radius at the top, like Vega-Lite's: its title, then circles at a few ticks of the scale, side by
// side, centered on one line, each labeled at its right, like a swatch. If they're wider than the
// chart, the ticks in the middle are dropped, keeping the smallest and the largest, then the largest.
function sizes(key, scale, options, maxWidth) {
  const s = scaleOf(scale);
  const label = labelOf(scale, options, maxWidth);
  const top = label == null ? 0 : lineHeight;
  const count = typeof options.ticks === "number" ? options.ticks : 3;
  const ticks = ticksOf(s, options, count).filter((d) => s(d) > 0);
  const format = formatOf(s, options, count);
  const layout = (values) => {
    const items = [];
    let x = 0;
    for (const d of values) {
      const r = s(d);
      items.push({d, x, r});
      x += 2 * r + 4 + widthOf(format(d)) + 12;
    }
    return [items, x - 12];
  };
  const candidates = [ticks, ticks.length > 2 ? [ticks[0], ticks[ticks.length - 1]] : null, ticks.slice(-1)];
  let [items, width] = layout(ticks);
  for (const values of candidates) {
    if (!values) continue;
    [items, width] = layout(values);
    if (width <= maxWidth) break;
  }
  // The row is as tall as the largest circle, with its stroke, or a line of text.
  const radius = Math.max(0, ...items.map(({r}) => r));
  const row = Math.max(2 * radius + 2, lineHeight);
  return {
    width: Math.max(titleWidth(label), width),
    height: top + row,
    draw(flow, x0, y0) {
      if (label != null) flow.datum(label).append(text, {...title, text: label, x: x0, y: y0});
      const k = keyOf(key);
      const middle = y0 + top + row / 2;
      flow.data(items).append(circle, {
        key: ({d}) => k(d),
        x: ({x, r}) => x0 + x + r,
        y: middle,
        r: ({r}) => r,
        fill: "none",
        stroke: "currentColor",
      });
      flow.data(items).append(text, {
        ...font,
        key: ({d}) => k(d),
        text: ({d}) => format(d),
        x: ({x, r}) => x0 + x + 2 * r + 4,
        y: middle,
        textBaseline: "middle",
      });
    },
  };
}

// A categorical color at the top: its title, then a swatch per value with its label, side by side,
// wrapping to new rows past the width of the chart, balanced.
function swatchRow(key, scale, options, maxWidth) {
  const {domain, range} = scale;
  const color = (d) => range[domain.indexOf(d) % range.length];
  const formatValue = typeof options.tickFormat === "function" ? options.tickFormat : (d) => `${d}`;
  const format = (d) => fit(formatValue(d), maxWidth - swatchSize - 4);
  const label = labelOf(scale, options, maxWidth);
  const top = label == null ? 0 : lineHeight;
  const widths = domain.map((d) => swatchSize + 4 + widthOf(format(d)));
  // The swatches side by side, wrapping past a width.
  const wrap = (limit) => {
    const items = [];
    let [x, row, width] = [0, 0, 0];
    domain.forEach((d, i) => {
      const w = widths[i];
      if (x > 0 && x + w > limit) [x, row] = [0, row + 1];
      items.push({d, x, y: top + row * lineHeight});
      width = Math.max(width, x + w);
      x += w + 12;
    });
    return {items, rows: domain.length ? row + 1 : 0, width};
  };
  // Like the columns on the right, the rows are balanced: as few as fit the width, each about as
  // wide, such as 4, 4, 3 and 3 rather than 5, 5, 3 and 1, by wrapping at the narrowest width that
  // needs no more rows.
  let {items, rows, width} = wrap(maxWidth);
  if (rows > 1) {
    let [lo, hi] = [Math.max(...widths), maxWidth];
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2;
      if (wrap(mid).rows > rows) lo = mid;
      else hi = mid;
    }
    ({items, width} = wrap(hi));
  }
  return {
    width: Math.max(titleWidth(label), width),
    height: top + rows * lineHeight,
    draw(flow, x0, y0) {
      if (label != null) flow.datum(label).append(text, {...title, text: label, x: x0, y: y0});
      const k = keyOf(key);
      // A legend whose items select, given a selection, keeps their boxes, and fades the items
      // not chosen while some are.
      const live = options.interactive;
      const faded = live && {fillOpacity: ({d}) => (live.faded(d) ? 0.3 : 1)};
      if (live) {
        for (const {d, x, y} of items) {
          const [left, top] = [x0 + x, y0 + y];
          live.boxes.push({
            key,
            d,
            left,
            right: left + swatchSize + 4 + widthOf(format(d)),
            top,
            bottom: top + lineHeight,
          });
        }
      }
      flow.data(items).append(rect, {
        key: ({d}) => k(d),
        x: ({x}) => x0 + x,
        y: ({y}) => y0 + y + 1,
        width: swatchSize,
        height: swatchSize,
        fill: ({d}) => color(d),
        ...faded,
      });
      flow.data(items).append(text, {
        ...font,
        key: ({d}) => k(d),
        text: ({d}) => format(d),
        x: ({x}) => x0 + x + swatchSize + 4,
        y: ({y}) => y0 + y,
        textBaseline: "top",
        ...faded,
      });
    },
  };
}

// A continuous color or an opacity on the right: its title, then a ramp standing up, low values at
// the bottom, with its ticks right of it, like a small axis of y. As for the ramp at the top, a scale
// to numbers places its ticks and samples its slices through the scale itself.
function rampY(key, scale, options, maxWidth) {
  const s = scaleOf(scale);
  const [d0, d1] = [scale.domain[0], scale.domain[scale.domain.length - 1]];
  const opacity = key.endsWith("Opacity");
  const label = labelOf(scale, options, maxWidth);
  const top = label == null ? 0 : lineHeight + 4;
  const height = Math.max(0, options.height ?? 120);
  const count = typeof options.ticks === "number" ? options.ticks : Math.max(2, height / 35);
  const ticks = ticksOf(s, options, count);
  const format = formatOf(s, options, count);
  const labeled = ticks.filter((d) => `${format(d) ?? ""}` !== "");
  const n = 64;
  const slices = Array.from({length: n}, (_, i) => i);
  // The ticks are placed through the scale itself, such as a log color, so that the ramp shares its
  // axis: a sequential scale maps to positions through its interpolator, and its slices take the
  // colors of the interpolator at their middles; another continuous scale, such as a log opacity or
  // colors of a range, maps to positions with its range, and its slices sample its domain.
  const sequential = typeof s.interpolator === "function";
  const p = sequential
    ? s.copy().interpolator((t) => t * height)
    : typeof s.invert === "function"
      ? s.copy().range([0, height])
      : null;
  const at = p ?? ((d) => ((d - d0) / (d1 - d0 || 1)) * height);
  const value = p?.invert ? (i) => p.invert(((i + 0.5) * height) / n) : (i) => d0 + ((d1 - d0) * (i + 0.5)) / n;
  const paint = sequential ? (i) => s.interpolator()((i + 0.5) / n) : (i) => s(value(i));
  // The labels at the ends are aligned inward, so that they stay within the ramp's height.
  const baselineOf = (d) => (at(d) <= 0.5 ? "bottom" : at(d) >= height - 0.5 ? "top" : "middle");
  return {
    width: Math.max(titleWidth(label), rampHeight + 4 + Math.max(0, ...labeled.map((d) => widthOf(format(d))))),
    height: top + height,
    draw(flow, x0, y0) {
      if (label != null) flow.datum(label).append(text, {...title, text: label, x: x0, y: y0});
      const bottom = y0 + top + height;
      flow.data(slices).append(rect, {
        key: (i) => `legend\0${key}\0slice\0${i}`,
        x: x0,
        // Slices overlap the next by a pixel, so that no seam shows between them, but the last.
        y: (i) => bottom - ((i + 1) * height) / n - (i < n - 1 ? 1 : 0),
        width: rampHeight,
        height: (i) => height / n + (i < n - 1 ? 1 : 0),
        ...(opacity ? {fill: "currentColor", fillOpacity: paint} : {fill: paint}),
      });
      flow.data(labeled).append(text, {
        ...font,
        key: keyOf(key),
        text: format,
        x: x0 + rampHeight + 4,
        y: (d) => bottom - at(d),
        textBaseline: baselineOf,
      });
    },
  };
}

// A radius on the right: its title, then circles at a few ticks of the scale, smallest first, from
// the top down, centered on one line, each labeled right of the largest.
function sizesY(key, scale, options, maxWidth) {
  const s = scaleOf(scale);
  const label = labelOf(scale, options, maxWidth);
  const top = label == null ? 0 : lineHeight;
  const count = typeof options.ticks === "number" ? options.ticks : 3;
  const ticks = ticksOf(s, options, count).filter((d) => s(d) > 0);
  const format = formatOf(s, options, count);
  const radius = Math.max(0, ...ticks.map((d) => s(d)));
  const items = [];
  let y = 0;
  for (const d of ticks) {
    const r = s(d);
    const h = Math.max(2 * r, lineHeight);
    items.push({d, r, y: y + h / 2});
    y += h + 4;
  }
  return {
    width: Math.max(titleWidth(label), 2 * radius + 6 + Math.max(0, ...ticks.map((d) => widthOf(format(d))))),
    height: top + 1 + Math.max(0, y - 4),
    draw(flow, x0, y0) {
      if (label != null) flow.datum(label).append(text, {...title, text: label, x: x0, y: y0});
      const k = keyOf(key);
      const y1 = y0 + top + 1;
      flow.data(items).append(circle, {
        key: ({d}) => k(d),
        x: x0 + radius,
        y: ({y}) => y1 + y,
        r: ({r}) => r,
        fill: "none",
        stroke: "currentColor",
      });
      flow.data(items).append(text, {
        ...font,
        key: ({d}) => k(d),
        text: ({d}) => format(d),
        x: x0 + 2 * radius + 6,
        y: ({y}) => y1 + y,
        textBaseline: "middle",
      });
    },
  };
}

// The block of a legend: horizontal at the top of the chart, vertical on its right.
function legendOf(key, scale, options, maxWidth, anchor = "top", maxHeight) {
  const right = anchor === "right";
  if (key === "r") return (right ? sizesY : sizes)(key, scale, options, maxWidth);
  if (scale.type === "ordinal")
    return right ? swatches(key, scale, options, maxWidth, maxHeight) : swatchRow(key, scale, options, maxWidth);
  return (right ? rampY : ramp)(key, scale, options, maxWidth);
}

// The gaps between legends: across a row or a column, and between rows or legends in a column, and
// between the legends at the top and the chart under them.
const legendSpace = 20;
const legendGap = 10;

// Lays out the legends at the top, like the swatches in each: side by side in a row while they fit
// the width, else from a new row under the tallest of the row. Returns the position of each block,
// and the height of the rows.
function rowsOf(blocks, maxWidth) {
  const placed = [];
  let [x, y, height] = [0, 0, 0];
  for (const block of blocks) {
    if (x > 0 && x + block.width > maxWidth) [x, y, height] = [0, y + height + legendGap, 0];
    placed.push({block, x, y});
    x += block.width + legendSpace;
    height = Math.max(height, block.height);
  }
  return [placed, placed.length ? y + height : 0];
}

// The blocks of the legends at the top of a chart, given the scales, the options of their legends
// by name, and the width from the left of the plot to the right of the chart.
function topBlocks(entries, scales, maxWidth) {
  return entries
    .filter(([key, {anchor}]) => scales[key] && anchor !== "right")
    .map(([key, options]) => legendOf(key, scales[key], options, maxWidth, "top"));
}

// The height of the legends at the top of a chart, for its default top margin: they start 3px from
// the top, and leave a gap over what's under them.
function legendsHeight(scales, legends, maxWidth) {
  const entries = keys.filter((key) => key in legends).map((key) => [key, legends[key]]);
  const [, height] = rowsOf(topBlocks(entries, scales, maxWidth), maxWidth);
  return height ? 3 + height + legendGap : 0;
}

// The width of the legends on the right of a chart, for its right margin: their columns, one legend
// under another while they fit the height of the frame, unshortened.
function legendsWidth(scales, legends, maxHeight) {
  let [x, y, columnWidth, any] = [0, 0, 0, false];
  for (const key of keys) {
    if (!(key in legends) || !scales[key] || legends[key].anchor !== "right") continue;
    const block = legendOf(key, scales[key], legends[key], Infinity, "right", maxHeight);
    if (y > 0 && y + block.height > maxHeight) [x, y, columnWidth] = [x + columnWidth + legendSpace, 0, 0];
    y += block.height + legendGap;
    columnWidth = Math.max(columnWidth, block.width);
    any = true;
  }
  return any ? x + columnWidth : 0;
}

// The scales of colors, radii and opacities resolved for the contexts, recorded with their labels as
// the legends draw them.
function recordedScales(data, colors) {
  const hints = channelHints(data);
  return Object.fromEntries(Object.keys(colors).map((key) => [key, labeled(resolve(colors[key]), hints[key])]));
}

// The width of the legends on the right of a chart, for the right margin of cm.plane, given the
// height of its frame.
export function rightLegends(data, colors, options, maxHeight) {
  return legendsWidth(recordedScales(data, colors), legendsOf(options), maxHeight);
}

// The room of the legends at the top of a chart, for the top margin of cm.plane or cm.polar, from
// the contexts, their colors, radii and opacities, resolved, and the options of their scales: those
// given legend: true or "top", recorded with their labels as the legends draw them, in the width
// from the left of the plot to the right of the chart.
export function topLegends(data, colors, options, maxWidth) {
  return legendsHeight(recordedScales(data, colors), legendsOf(options), maxWidth);
}

// Draws the legends of the scales recorded by cm.plane or cm.polar besides positions: swatches for
// categorical colors, a ramp for continuous colors and opacities, and circles for radii, each under
// its title. Like Plot's, they're at the top of the chart by default, horizontal, 3px from the top,
// from the left of the plot, or the left margin of cm.polar, side by side while they fit the width,
// else in rows; with anchor "right", they're vertical, right of the frame from its top, like
// Vega-Lite's, one under another while they fit its height, else in columns, and swatches past its
// height in balanced columns too. The frame of cm.polar is its disc. Like Plot's, a chart draws the
// legends of the scales given legend: true, or a side, such as {fill: {legend: "right"}}, whose
// options default to those of the scale; the margins of cm.plane fit those at the top and on the
// right, past its axes, and cm.polar's those at the top. A legend added explicitly to the chart replaces them, and takes their
// options and sides; the names of scales, such as {fill: {label: "Species"}}, take the options of
// each legend, or false to skip it, and the other options apply to all of them, such as anchor.
// A chart nested in a grid of cells, such as facets, draws its legends once for the grid: at the
// top of the parents' frames, from the left of the grid, or on the right of the grid, past its axes
// there, with room kept for them; a chart nested elsewhere, such as glyphs at points, or one whose
// data is shared by its cells, given as an array rather than a function, has none.
function drawLegend(flow, value, {scales = {}, frame, guides, index = 0, accessors = {}, options = {}} = {}) {
  if (frame?.nested && !guides?.legendAt) return;
  const legends = guides?.legends ?? {};
  let entries;
  if (options.implicit) {
    if (replaced(flow, [legend], ({guides: other}) => other.id === guides.id, guides)) return;
    entries = keys.filter((key) => key in legends).map((key) => [key, legends[key]]);
  } else {
    const shared = Object.fromEntries(Object.entries(options).filter(([key]) => !keys.includes(key)));
    entries = keys
      .filter((key) => options[key] !== false)
      .map((key) => {
        const own = {...legends[key], ...shared, ...options[key]};
        return [key, {...own, anchor: options[key]?.anchor ?? options.anchor ?? legends[key]?.anchor ?? "top"}];
      });
  }
  entries = entries.filter(([key]) => scales[key]);
  entries = interactive(flow, entries, scales, index, accessors);
  const {width, height} = flow.renderer()._props;
  const polar = frame?.type === "polar";
  // Where the legends are drawn, in the coordinates of the root: at the top, from the left of the
  // plot, or of the box of a polar chart inside its margins, as the top margin measured them, and on
  // the right, past the axes on the right of the plot, as cm.plane records them; in a grid of cells,
  // where gridFrames placed them, drawn by one cell, in its coordinates.
  const at = guides?.legendAt;
  const [ox, oy] = at?.origin ?? [0, 0];
  const right = polar ? frame.cx + frame.outerRadius : (frame?.right ?? width);
  const left = at ? at.left : (frame?.left ?? 3);
  const top = at ? at.top : 3;
  const x0 = at ? at.x : (guides?.legendX ?? right + 12);
  const y0 = at ? at.y0 : polar ? frame.cy - frame.outerRadius : (frame?.top ?? 3);
  const y1 = at ? at.y1 : polar ? frame.cy + frame.outerRadius : (frame?.bottom ?? height);
  const maxWidth = Math.max(0, width - 3 - left);
  const [rows] = rowsOf(topBlocks(entries, scales, maxWidth), maxWidth);
  for (const {block, x, y} of rows) block.draw(flow, left - ox + x, top - oy + y);
  // On the right, one under another while they fit the height, else from the top of a new column
  // right of the widest of the column, if it fits the width left there; otherwise under the others,
  // as the right margin leaves no room for another column.
  let [x, y, columnWidth] = [0, 0, 0];
  for (const [key, options] of entries.filter(([, {anchor}]) => anchor === "right")) {
    const blockAt = (x) => legendOf(key, scales[key], options, Math.max(0, width - 3 - x0 - x), "right", y1 - y0);
    let block = blockAt(x);
    if (y > 0 && y + block.height > y1 - y0) {
      const next = x + columnWidth + legendSpace;
      const moved = blockAt(next);
      if (x0 + next + moved.width <= width - 3) [x, y, columnWidth, block] = [next, 0, 0, moved];
    }
    block.draw(flow, x0 - ox + x, y0 - oy + y);
    y += block.height + legendGap;
    columnWidth = Math.max(columnWidth, block.width);
  }
}

// Legends receive their options as they are, such as a tickFormat function, not per datum.
export const legend = mark(drawLegend);

// What a value is compared by, like InternSet: its primitive value, such as a date by its time.
const intern = (value) => (value !== null && typeof value === "object" ? value.valueOf() : value);

// The legends of categories given a selection as as, such as .add(cm.legend, {fill: {as: sel}}),
// select by their items: clicking an item chooses its category alone, or with shift, adds it to
// those chosen or removes it, as every click does with multiple, such as for checkboxes; clicking
// the category chosen alone, or a double-click anywhere on the chart, clears them. The clause, of
// source, the legend by default, is that of the values of the channel in the data, by the accessor
// that cm.encode recorded, so that the marks of every row of those categories react, such as by
// filter or match. The categories chosen are kept in a signal, so that the legend draws again,
// fading the others, or with fade "chosen", the categories chosen, such as series hidden.
function interactive(flow, entries, scales, index, accessors) {
  const selecting = entries.filter(
    ([key, {as}]) => as && accessors[key] && scales[key]?.type === "ordinal" && key !== "r",
  );
  const node = flow._parent;
  // A legend that no longer selects, such as one whose scale isn't of categories anymore, drops its
  // handlers and clears what it chose.
  if (!selecting.length) return (unregister(flow.renderer(), node), entries);
  const boxes = [];
  const origin = originOf(node, index);
  // One region for the legends of a chart, drawn once, such as by one cell of a grid.
  const entry = register(flow.renderer(), node, 0, {boxes, origin}, flow._context);
  entry.chosen ??= new Map();
  entry.sources ??= new Map();
  const byKey = new Map();
  const live = new Map();
  for (const [key, options] of selecting) {
    if (!entry.chosen.has(key)) entry.chosen.set(key, signal([]));
    if (!entry.sources.has(key)) entry.sources.set(key, {});
    const values = entry.chosen.get(key).value;
    const chosen = new InternSet(values);
    byKey.set(key, options);
    // The items not chosen fade while some are, or with fade "chosen", those chosen, such as series
    // hidden.
    const faded = options.fade === "chosen" ? (d) => chosen.has(d) : (d) => values.length > 0 && !chosen.has(d);
    live.set(key, {boxes, faded});
  }
  const sourceOf = (key) => byKey.get(key).source ?? entry.sources.get(key);
  // A legend of a channel that no longer selects, or now selects in another selection, clears what
  // it chose in the selection it had.
  for (const [key, options] of entry.byKey ?? []) {
    if (byKey.get(key)?.as === options.as) continue;
    options.as.set(options.source ?? entry.sources.get(key), null);
    entry.chosen.get(key).value = [];
  }
  entry.byKey = byKey;
  entry.click = ([px, py], {shift}) => {
    const [ox, oy] = origin;
    const box = boxes.find((b) => px >= b.left + ox && px <= b.right + ox && py >= b.top + oy && py <= b.bottom + oy);
    if (!box) return false;
    const {key, d} = box;
    const chosen = entry.chosen.get(key);
    const values = chosen._value;
    const has = values.some((v) => intern(v) === intern(d));
    const next =
      shift || byKey.get(key).multiple
        ? has
          ? values.filter((v) => intern(v) !== intern(d))
          : [...values, d]
        : has && values.length === 1
          ? []
          : [d];
    chosen.value = next;
    byKey.get(key).as.set(sourceOf(key), next.length ? {value: accessors[key], values: next} : null);
    return true;
  };
  entry.dblclick = () => {
    for (const [key, chosen] of entry.chosen) {
      if (!byKey.has(key) || !chosen._value.length) continue;
      chosen.value = [];
      byKey.get(key).as.set(sourceOf(key), null);
    }
  };
  entry.drop = () => {
    for (const key of byKey.keys()) byKey.get(key).as.set(sourceOf(key), null);
  };
  return entries.map(([key, options]) => [key, live.has(key) ? {...options, interactive: live.get(key)} : options]);
}
