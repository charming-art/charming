import {normalizeColorString} from "../../core/color.js";

export function canvas$ellipse({x = 0, y = 0, rx = 0, ry = 0, stroke, strokeWidth, fill, fillOpacity, strokeOpacity}) {
  // A negative radius, such as from an ease that overshoots, draws nothing, as with SVG.
  if (!(rx >= 0 && ry >= 0)) return this;
  const context = this._context;
  stroke = normalizeColorString(stroke, strokeOpacity);
  fill = normalizeColorString(fill, fillOpacity);
  context.save();
  context.beginPath();
  if (stroke) context.strokeStyle = stroke;
  if (strokeWidth) context.lineWidth = strokeWidth;
  context.fillStyle = fill;
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fill();
  if (stroke) context.stroke();
  context.closePath();
  context.restore();
  return this;
}
