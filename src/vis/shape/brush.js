import {mark} from "../../core/shape/define.js";
import {rect} from "../../core/shape/rect.js";
import {signal} from "../../core/signal.js";
import {register} from "../interaction/registry.js";
import {originOf} from "../transform/scales.js";
import {pointsOf} from "./nearest.js";
import {keyword, maybeKeyword} from "../../core/keyword.js";
import {selectionOf} from "../selection.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// The extent follows the pointer at once, even in a flow with transitions, which animate the marks
// it selects: it updates, enters and exits without a duration.
const immediate = {duration: 0, enter: {duration: 0}, exit: {duration: 0}};

function contains({x0, x1, y0, y1}, [px, py]) {
  return px >= x0 && px <= x1 && py >= y0 && py <= y1;
}

function regionAt(regions, [px, py]) {
  return regions.find(({left, right, top, bottom}) => px >= left && px <= right && py >= top && py <= bottom);
}

// The extent from the point a drag started at to the pointer, in the frame of its region: along the
// positions brushed, and across the whole frame along the others.
function extentOf(region, dims, [x0, y0], [x1, y1]) {
  const {left, right, top, bottom} = region;
  const brushX = dims.includes("x");
  const brushY = dims.includes("y");
  const [ax, bx] = [clamp(x0, left, right), clamp(x1, left, right)];
  const [ay, by] = [clamp(y0, top, bottom), clamp(y1, top, bottom)];
  return {
    index: region.index,
    x0: brushX ? Math.min(ax, bx) : left,
    x1: brushX ? Math.max(ax, bx) : right,
    y0: brushY ? Math.min(ay, by) : top,
    y1: brushY ? Math.max(ay, by) : bottom,
  };
}

// An extent moved by dx and dy, kept in the frame of its region.
function moved(extent, region, dx, dy) {
  const {left, right, top, bottom} = region;
  const kx = clamp(dx, left - extent.x0, right - extent.x1);
  const ky = clamp(dy, top - extent.y0, bottom - extent.y1);
  return {...extent, x0: extent.x0 + kx, x1: extent.x1 + kx, y0: extent.y0 + ky, y1: extent.y1 + ky};
}

// The clause of the rows under an extent: those whose boxes it overlaps, such as bars, along the
// positions brushed, by their keys if they have them, else their datums; or, with select "range",
// the ranges of the positions brushed, so that any row may be tested by the values of its datum,
// such as the rows of other views, each value covering its band if the scale has bands, so that a
// bar is chosen if the extent overlaps it; without the accessor or the scale of a position, the rows
// under it.
function clauseOf(region, dims, select, extent) {
  const {
    group,
    value,
    accessors = {},
    scales = {},
    origin: [ox, oy],
  } = region;
  const bounds = {x: [extent.x0, extent.x1, ox], y: [extent.y0, extent.y1, oy]};
  if (select === "range" && dims.every((dim) => accessors[dim] && scales[dim]?.apply)) {
    return {
      ranges: dims.map((dim) => {
        const [lo, hi, o] = bounds[dim];
        const scale = scales[dim];
        const half = scale.width ? (v) => Math.abs(scale.width(v)) / 2 : undefined;
        return {value: accessors[dim], map: scale.apply, half, range: [lo - o, hi - o]};
      }),
    };
  }
  const I = region.points.filter((point) =>
    dims.every((dim) => {
      const [lo, hi] = bounds[dim];
      return point[`${dim}0`] <= hi && point[`${dim}1`] >= lo;
    }),
  );
  const keys = value.key;
  return keys ? {keys: I.map(({i}) => keys[i])} : {datums: I.map(({i}) => group[i])};
}

// The cursor over a brush, like d3's: a crosshair where a drag would brush, and move over the
// extent, where a drag would move it; the default elsewhere, and once the brush is dropped. A brush
// restores only the cursor it set, as other brushes over the same renderer may set theirs.
function hover(entry, style, cursor) {
  if (!style) return;
  if (cursor) {
    entry.cursor = style.cursor = cursor;
  } else if (entry.cursor) {
    if (style.cursor === entry.cursor) style.cursor = "";
    entry.cursor = null;
  }
}

// Like d3's brush, touches over the renderer drag a brush rather than pan the page, which would
// cancel the pointer as the drag starts; once no brush is drawn there, they pan again. Returns the
// style of the renderer's node, if any, for the cursor.
function touchable(entry, renderer) {
  entry.touch = true;
  const style = renderer.node().style;
  if (style) style.touchAction = "none";
  return style;
}

// Draws the extents of a brush over the chart, from the coordinates of the renderer to those of
// the flow, at its origin, filled at an opacity: light for a brush over the plot, so that the
// marks show through it, and darker for the thin extents along axes, so that they show.
function drawExtents(flow, extents, [ox, oy], fillOpacity) {
  flow.data(extents).append(rect, {
    x: (d) => d.x0 - ox,
    y: (d) => d.y0 - oy,
    width: (d) => d.x1 - d.x0,
    height: (d) => d.y1 - d.y0,
    fill: "currentColor",
    fillOpacity,
    stroke: "currentColor",
    strokeOpacity: 0.5,
    ...immediate,
  });
}

function brusher(dims) {
  // A brush: dragging in the frame of a chart selects the rows under the extent dragged, in a
  // selection given as as, as the clause of source, the brush by default, or a name given, such as
  // for test's except. It brushes along x, y or both. Dragging inside the extent moves it, and a
  // click without a drag clears it. In facets, a brush is in one cell at a time: dragging in another
  // starts anew there. It selects the rows under it, by default in two dimensions, or the ranges of
  // the positions it brushes, by default in one, with select "rows" or "range". The extent is drawn
  // over the chart, and drawn again as it changes, as it's kept in a signal.
  function brush(flow, value, {frame, group, index, accessors, scales, folded, options = {}} = {}) {
    const {source: name} = options;
    const selection = selectionOf(options.as);
    const select = maybeKeyword(options.select, "select", ["rows", "range"]) ?? (dims.length === 2 ? "rows" : "range");
    if (!selection) return;
    // By the other position, it brushes each axis of the categories of that position.
    if (options.by != null) {
      keyword(options.by, "by", dims.length === 1 ? [dims[0] === "y" ? "x" : "y"] : []);
      return brushBy(flow, value, {frame, group, index, scales, folded, options});
    }
    const node = flow._parent;
    const source = name ?? node;
    const renderer = flow.renderer();
    const [ox, oy] = originOf(node, index);
    const {width, height} = renderer._props;
    const {left = 0, right = width, top = 0, bottom = height} = frame ?? {};
    const entry = register(
      renderer,
      node,
      index,
      {
        index,
        left: left + ox,
        right: right + ox,
        top: top + oy,
        bottom: bottom + oy,
        origin: [ox, oy],
        points: pointsOf(flow._data, value, [ox, oy]),
        group,
        value,
        accessors,
        scales,
      },
      flow._context,
    );
    entry.extent ??= signal(null);
    const style = touchable(entry, renderer);
    const regionOf = (index) => entry.regions.find((region) => region.index === index);
    const set = (extent) => {
      entry.extent.value = extent;
      const region = extent && regionOf(extent.index);
      selection.set(source, region ? clauseOf(region, dims, select, extent) : null);
    };
    entry.down = (point) => {
      const region = regionAt(entry.regions, point);
      if (!region) return false;
      const extent = entry.extent._value;
      const inside = extent?.index === region.index && contains(extent, point);
      entry.drag = {from: point, region: region.index, extent: inside ? extent : null, moved: false};
      return true;
    };
    entry.move = (point) => {
      const {drag} = entry;
      if (!drag) {
        const region = regionAt(entry.regions, point);
        const extent = entry.extent._value;
        const inside = region && extent?.index === region.index && contains(extent, point);
        return hover(entry, style, inside ? "move" : region ? "crosshair" : "");
      }
      const region = regionOf(drag.region);
      if (!region) return;
      const [dx, dy] = [point[0] - drag.from[0], point[1] - drag.from[1]];
      // A click, such as one that moves the pointer nowhere, clears the brush rather than drag it.
      if (!drag.moved && !dx && !dy) return;
      drag.moved = true;
      set(drag.extent ? moved(drag.extent, region, dx, dy) : extentOf(region, dims, drag.from, point));
    };
    // A release ends a drag, and says whether it moved, as then it isn't a click.
    entry.up = () => {
      const {drag} = entry;
      entry.drag = null;
      if (drag && !drag.moved) set(null);
      return !!drag?.moved;
    };
    entry.leave = () => !entry.drag && hover(entry, style, "");
    entry.drop = () => {
      hover(entry, style, "");
      selection.set(source, null);
    };
    const extent = entry.extent.value;
    if (extent?.index === index) drawExtents(flow, [extent], [ox, oy], 0.08);
  }
  // A brush of each axis of a position by the categories of the other, such as the dimensions of
  // parallel coordinates, with by the other position, "x" for brushY and "y" for brushX: a column of
  // width pixels (16 by default) around the axis of each category, along the frame, each with its
  // own extent. Dragging anywhere in the frame brushes the axis nearest the pointer, or, with width
  // given, only within its column; dragging inside its extent moves it, and a click without a drag
  // clears it. The brush is one view, as cm.brush: one clause, of source, that keeps the rows within
  // every axis brushed, so that test may except it.
  // The rows folded from the fields of the same rows by cm.fold are chosen by the ranges of those
  // fields in the rows they came from, mapped by the scale of each category; others, by the rows
  // under the extents in their columns, those under all of them. In facets, it brushes one cell at a
  // time, as cm.brush.
  function brushBy(flow, value, {frame, group, index, scales = {}, folded, options}) {
    const {source: name, width: size = 16} = options;
    const selection = selectionOf(options.as);
    // How far from its axis a drag brushes it: anywhere by default, as the nearest axis, so that the
    // frame is split between the axes, halfway between each two, whatever its width and their count.
    const reach = options.width === undefined ? Infinity : size / 2;
    const [dim] = dims;
    const across = dim === "y" ? "x" : "y";
    const records = scales[dim]?.[dim === "y" ? "byX" : "byY"];
    const other = scales[across];
    const node = flow._parent;
    const source = name ?? node;
    const renderer = flow.renderer();
    const [ox, oy] = originOf(node, index);
    const o = dim === "y" ? oy : ox;
    const {width, height} = renderer._props;
    const {left = 0, right = width, top = 0, bottom = height} = frame ?? {};
    const points = pointsOf(flow._data, value, [ox, oy]);
    // The column of each category, in the coordinates of the renderer, at its axis; none without
    // scales by category, such as a chart drawn again without them.
    const columns =
      records && other?.apply
        ? Array.from(records, ([category, record]) => {
            const at = other.apply(category) + (dim === "y" ? ox : oy);
            const box =
              dim === "y"
                ? {index, left: at - size / 2, right: at + size / 2, top: top + oy, bottom: bottom + oy}
                : {index, left: left + ox, right: right + ox, top: at - size / 2, bottom: at + size / 2};
            return {category, record, at, box};
          })
        : [];
    // Each cell is a region of the brush, with its columns, so that the handlers find the cell
    // under the pointer, and its scales as last drawn.
    const entry = register(
      renderer,
      node,
      index,
      {index, left: left + ox, right: right + ox, top: top + oy, bottom: bottom + oy, columns, points, group, value},
      flow._context,
    );
    entry.extents ??= signal(new Map());
    const style = touchable(entry, renderer);
    const regionOf = (index) => entry.regions.find((region) => region.index === index);
    const columnOf = (region, category) => region?.columns.find((column) => column.category === category);
    // The nearest axis within reach of the pointer, along the frame, so that axes closer than a
    // column apart each keep their own side, and those at the edges are reached from inside.
    const columnAt = (point) => {
      const region = regionAt(entry.regions, point);
      if (!region) return null;
      const [p, q] = dim === "y" ? point : [point[1], point[0]];
      const [lo, hi] = dim === "y" ? [region.top, region.bottom] : [region.left, region.right];
      if (q < lo || q > hi) return null;
      let nearest = null;
      for (const column of region.columns) {
        const d = Math.abs(p - column.at);
        if (d <= reach && (!nearest || d < Math.abs(p - nearest.at))) nearest = column;
      }
      return nearest && {region, column: nearest};
    };
    // The clause of the extents of a cell: the ranges of the fields of all the axes brushed, if
    // folded; else the rows under every extent in its column.
    const clauseOf = (region, extents) => {
      const brushed = Array.from(extents, ([category, extent]) => [columnOf(region, category), extent]);
      const range = (extent) => (dim === "y" ? [extent.y0 - o, extent.y1 - o] : [extent.x0 - o, extent.x1 - o]);
      if (brushed.every(([{category}]) => folded?.fields.includes(category))) {
        return {
          ranges: brushed.map(([{category, record}, extent]) => ({
            value: (d) => d?.[category],
            map: record.apply,
            range: range(extent),
          })),
        };
      }
      const under = brushed.map(([{box}, extent]) => {
        const [lo, hi] = dim === "y" ? [extent.y0, extent.y1] : [extent.x0, extent.x1];
        const I = region.points.filter(
          (p) =>
            p.x0 <= box.right &&
            p.x1 >= box.left &&
            p.y0 <= box.bottom &&
            p.y1 >= box.top &&
            p[`${dim}0`] <= hi &&
            p[`${dim}1`] >= lo,
        );
        return new Set(I.map(({i}) => (region.value.key ? region.value.key[i] : region.group[i])));
      });
      const [first = new Set(), ...rest] = under;
      const chosen = Array.from(first).filter((d) => rest.every((set) => set.has(d)));
      return region.value.key ? {keys: chosen} : {datums: chosen};
    };
    // Sets the extent of an axis of a cell, or clears it with null; brushing another cell starts anew.
    const set = (region, category, extent) => {
      const extents = new Map(
        Array.from(entry.extents._value).filter(([, e]) => e.index === region.index && columnOf(region, e.category)),
      );
      if (extent) extents.set(category, {...extent, category});
      else extents.delete(category);
      entry.extents.value = extents;
      selection.set(source, extents.size ? clauseOf(region, extents) : null);
    };
    // The extents of axes no longer drawn, such as a dimension dropped, are cleared, with the clause.
    const own = entry.extents._value;
    const kept = Array.from(own).filter(
      ([category, e]) => e.index !== index || columns.some((c) => c.category === category),
    );
    if (kept.length !== own.size) {
      entry.extents._value = new Map(kept);
      const extents = new Map(kept.filter(([, e]) => e.index === index));
      selection.set(source, extents.size ? clauseOf(regionOf(index), extents) : null);
    }
    entry.down = (point) => {
      const at = columnAt(point);
      if (!at) return false;
      const {region, column} = at;
      const extent = entry.extents._value.get(column.category);
      const inside = extent?.index === region.index && contains(extent, point);
      entry.drag = {
        from: point,
        index: region.index,
        category: column.category,
        extent: inside ? extent : null,
        moved: false,
      };
      return true;
    };
    entry.move = (point) => {
      const {drag} = entry;
      if (!drag) {
        const at = columnAt(point);
        const extent = at && entry.extents._value.get(at.column.category);
        const inside = !!extent && extent.index === at.region.index && contains(extent, point);
        return hover(entry, style, inside ? "move" : at ? "crosshair" : "");
      }
      const region = regionOf(drag.index);
      const column = columnOf(region, drag.category);
      if (!column) return;
      const [dx, dy] = [point[0] - drag.from[0], point[1] - drag.from[1]];
      // A click, such as one that moves the pointer nowhere, clears the axis rather than drag it.
      if (!drag.moved && !dx && !dy) return;
      drag.moved = true;
      const {box} = column;
      set(region, drag.category, drag.extent ? moved(drag.extent, box, dx, dy) : extentOf(box, dims, drag.from, point));
    };
    entry.up = () => {
      const {drag} = entry;
      entry.drag = null;
      const region = drag && regionOf(drag.index);
      if (region && !drag.moved) set(region, drag.category, null);
      return !!drag?.moved;
    };
    entry.leave = () => !entry.drag && hover(entry, style, "");
    entry.drop = () => {
      hover(entry, style, "");
      selection.set(source, null);
    };
    const extents = Array.from(entry.extents.value.values()).filter((extent) => extent.index === index);
    if (extents.length) drawExtents(flow, extents, [ox, oy], 0.15);
  }

  // A brush receives its options as they are, such as its selection, and its extent is drawn over
  // the chart.
  return mark(brush, {overlay: true});
}

// Brushes along x, such as the dates of a time series.
export const brushX = brusher(["x"]);

// Brushes along y.
export const brushY = brusher(["y"]);

// Brushes along x and y, such as the points of a scatterplot.
export const brush = brusher(["x", "y"]);
