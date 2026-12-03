import {paint} from "./paint.js";

const segments = 64;

// A circle as a polygon, built where it's drawn, so that it's round in pixels too, where cells are
// taller than wide.
export function terminal$circle({x = 0, y = 0, r = 0, ...options}) {
  if (!(r > 0) || !paint(this, options)) return;
  const X = new Float64Array(segments);
  const Y = new Float64Array(segments);
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * 2 * Math.PI;
    X[i] = x + r * Math.cos(a);
    Y[i] = y + r * Math.sin(a);
  }
  this._backend.polygon(X, Y, true);
}
