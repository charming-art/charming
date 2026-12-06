import {center} from "./box.js";
import {primitive} from "./define.js";

// Like cm.circle, an ellipse can span from x to x1 and from y to y1, in either order: it's centered
// in that box, and without rx or ry, it fills the box, unlike a circle, which fits its smaller side.
// A radius that's missing, along a position that doesn't span, is the other one, so that an ellipse
// with only rx is a circle.
function maybeBox(value, options) {
  const {value: centered, spanX, spanY} = center(value, options);
  if (value.rx !== undefined && value.ry !== undefined) return centered;
  const half = (V, V1) => V1.map((v1, i) => Math.abs(v1 - V[i]) / 2);
  const RX = spanX ? half(value.x, value.x1) : undefined;
  const RY = spanY ? half(value.y, value.y1) : undefined;
  return {...centered, rx: value.rx ?? RX ?? value.ry ?? RY, ry: value.ry ?? RY ?? value.rx ?? RX};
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
