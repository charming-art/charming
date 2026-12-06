import {paint} from "./paint.js";

const segments = 64;

// An ellipse as a polygon, like a circle, built where it's drawn.
export function terminal$ellipse({x = 0, y = 0, rx = 0, ry = 0, ...options}) {
  if (!(rx > 0) || !(ry > 0) || !paint(this, options)) return;
  const X = new Float64Array(segments);
  const Y = new Float64Array(segments);
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * 2 * Math.PI;
    X[i] = x + rx * Math.cos(a);
    Y[i] = y + ry * Math.sin(a);
  }
  this._backend.polygon(X, Y, true);
}
