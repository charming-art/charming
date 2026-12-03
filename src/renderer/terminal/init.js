import {context2d} from "../../toolkit/context2d/context2d.js";
import {Backend} from "./backend/index.js";
import {measureText} from "./measure.js";

export const TERMINAL_CLASS = "charming-terminal";

// The size of the grid, and of the canvas that shows it, in whole cells. In pixel units, the grid
// is the width and the height in cells of cellWidth by cellHeight, or the given cols and rows, and
// the width and the height are those of the grid, so that charts are laid out on it. In cell units,
// the width and the height are the cols and the rows, which are computed from a size in pixels on
// screen if they're not given.
function gridOf(props, width, height, cols, rows) {
  const {units, cellWidth, cellHeight, glyphWidth, glyphHeight} = props;
  if (units === "pixels") {
    cols = Math.floor(cols ?? width / cellWidth);
    rows = Math.floor(rows ?? height / cellHeight);
    width = cols * cellWidth;
    height = rows * cellHeight;
  } else {
    cols = Math.floor(cols ?? width / glyphWidth);
    rows = Math.floor(rows ?? height / glyphHeight);
    width = cols;
    height = rows;
  }
  // The smallest step the terminal draws, a cell, in the units of the shapes, for charts to snap to.
  const resolution = units === "pixels" ? [cellWidth, cellHeight] : [1, 1];
  return {cols, rows, width, height, resolution, pixelWidth: cols * glyphWidth, pixelHeight: rows * glyphHeight};
}

// Makes the grid: the backend, the buffer, and the canvas, resized in place if it exists.
export function layout(renderer, grid) {
  const props = renderer._props;
  Object.assign(props, grid);
  const {cols, rows, pixelWidth, pixelHeight, units, cellWidth, cellHeight, glyphWidth, glyphHeight} = props;
  if (renderer._context) {
    const {canvas} = renderer._context;
    const dpr = canvas.width / parseFloat(canvas.style.width) || devicePixelRatio;
    canvas.width = pixelWidth * dpr;
    canvas.height = pixelHeight * dpr;
    canvas.style.width = pixelWidth + "px";
    canvas.style.height = pixelHeight + "px";
    renderer._context.scale(dpr, dpr);
  } else {
    renderer._context = context2d({width: pixelWidth, height: pixelHeight});
    renderer._context.canvas.classList.add(TERMINAL_CLASS);
  }
  renderer._buffer = Array.from({length: cols * rows * 4}, () => null);
  renderer._backend = Backend.new(cols, rows);
  if (units === "pixels") renderer._backend.baseScale(1 / cellWidth, 1 / cellHeight);
  // The slope of a line is seen with cells as tall as they're shown.
  const aspect = glyphHeight / glyphWidth;
  if (aspect > 0 && Number.isFinite(aspect)) renderer._backend.aspect(aspect);
  renderer.clear({fill: props.background});
}

// Default options from: https://github.com/xtermjs/xterm.js/blob/ac0207bf2e8a923d0cff95cc383f6f3e36a2e923/src/common/services/OptionsService.ts#LL12C1-L12C1
export function terminal$init({
  width,
  height,
  cols,
  rows,
  units = "cells",
  cellWidth = 6,
  cellHeight = 12,
  mode = "single",
  fontFamily = "courier-new, courier, monospace",
  fontSize = 15,
  fontWeight = "normal",
} = {}) {
  if (units !== "cells" && units !== "pixels")
    throw new Error(`Unknown terminal units: ${units}; use "cells" or "pixels".`);
  const {width: tw, height: th} = measureText("W", {fontSize, fontFamily, fontWeight});
  const props = Object.assign(this._props, {
    mode,
    units,
    // The size of a cell in pixels, in pixel units.
    cellWidth: units === "pixels" ? cellWidth : 1,
    cellHeight: units === "pixels" ? cellHeight : 1,
    // The size of a cell as shown.
    glyphWidth: mode === "double" ? tw * 2 : tw,
    glyphHeight: th,
    fontSize,
    fontFamily,
    fontWeight,
    background: "#000",
    // Characters stand in cells: text isn't turned, so a chart keeps its titles level.
    upright: true,
  });
  layout(this, gridOf(props, width, height, cols, rows));
  return this;
}

// Resizes the grid to a size in the units of the shapes: in cells, the cols and the rows.
export function terminal$resize(width, height) {
  const props = this._props;
  if (props.width === width && props.height === height) return this;
  if (props.units === "pixels") layout(this, gridOf(props, width, height));
  else layout(this, gridOf(props, width, height, width, height));
  return this;
}
