import {mark} from "../../core/shape/define.js";
import {rect} from "../../core/shape/rect.js";
import {signal} from "../../core/signal.js";
import {register} from "../interaction/registry.js";
import {originOf} from "../transform/scales.js";
import {pointsOf} from "./nearest.js";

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

function brusher(dims) {
  // A brush: dragging in the frame of a chart selects the rows under the extent dragged, in a
  // selection given as as, as the clause of source, the brush by default, or a name given, such as
  // for test's except. It brushes along x, y or both. Dragging inside the extent moves it, and a
  // click without a drag clears it. In facets, a brush is in one cell at a time: dragging in another
  // starts anew there. It selects the rows under it, by default in two dimensions, or the ranges of
  // the positions it brushes, by default in one, with select "rows" or "range". The extent is drawn
  // over the chart, and drawn again as it changes, as it's kept in a signal.
  function brush(flow, value, {frame, group, index, accessors, scales, options = {}} = {}) {
    const {as: selection, source: name, select = dims.length === 2 ? "rows" : "range"} = options;
    if (!selection) return;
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
    // Like d3's brush, touches over the renderer drag the brush rather than pan the page, which
    // would cancel the pointer as the drag starts; once no brush is drawn there, they pan again.
    entry.touch = true;
    const style = renderer.node().style;
    if (style) style.touchAction = "none";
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
      if (!drag) return;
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
    entry.drop = () => selection.set(source, null);
    const extent = entry.extent.value;
    if (!extent || extent.index !== index) return;
    flow.data([extent]).append(rect, {
      x: (d) => d.x0 - ox,
      y: (d) => d.y0 - oy,
      width: (d) => d.x1 - d.x0,
      height: (d) => d.y1 - d.y0,
      fill: "currentColor",
      fillOpacity: 0.08,
      stroke: "currentColor",
      strokeOpacity: 0.5,
      ...immediate,
    });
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
