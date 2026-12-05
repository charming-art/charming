import {center} from "./box.js";
import {primitive} from "./define.js";

// Like cm.circle, an ellipse can span from x to x1 and from y to y1, in either order: it's centered
// in that box, and without rx or ry, it fills the box, unlike a circle, which fits its smaller side.
// Along a position that doesn't span, its radius is the other one, as for a circle.
function maybeBox(value, options) {
  const {value: centered, spanX, spanY} = center(value, options);
  if (!spanX && !spanY) return centered;
  const {x: X, x1: X1, y: Y, y1: Y1} = value;
  const n = (spanX ? X1 : Y1).length;
  const RX = spanX ? Array.from({length: n}, (_, i) => Math.abs(X1[i] - X[i]) / 2) : null;
  const RY = spanY ? Array.from({length: n}, (_, i) => Math.abs(Y1[i] - Y[i]) / 2) : null;
  if (value.rx === undefined) centered.rx = RX ?? value.ry ?? RY;
  if (value.ry === undefined) centered.ry = RY ?? value.rx ?? RX;
  return centered;
}

function drawEllipse(renderer, I, value, options) {
  value = maybeBox(value, options);
  const {
    x: X = [],
    y: Y = [],
    rx: RX = [],
    ry: RY = [],
    fill: F = [],
    stroke: S = [],
    strokeWidth: SW = [],
    fillOpacity: FO = [],
    strokeOpacity: SO = [],
  } = value;
  for (const i of I) {
    renderer.ellipse({
      x: X[i],
      y: Y[i],
      rx: RX[i],
      ry: RY[i],
      fill: F[i],
      stroke: S[i],
      strokeWidth: SW[i],
      fillOpacity: FO[i],
      strokeOpacity: SO[i],
    });
  }
}

export const ellipse = primitive(drawEllipse, {defined: ["x", "y", "rx", "ry"], prepare: maybeBox});
