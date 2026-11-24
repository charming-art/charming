import {paint} from "./paint.js";

export function terminal$polygon({x: X, y: Y, ...options}) {
  if (!X?.length || !paint(this, options)) return;
  this._backend.polygon(Float64Array.from(X), Float64Array.from(Y), true);
}
