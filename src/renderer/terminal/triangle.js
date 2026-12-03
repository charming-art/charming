import {paint} from "./paint.js";

export function terminal$triangle({x, y, x1, y1, x2, y2, rotate, ...options}) {
  const backend = this._backend;
  if (!paint(this, options)) return;
  backend.pushMatrix();
  if (rotate) backend.rotate(rotate);
  backend.polygon(new Float64Array([x, x1, x2]), new Float64Array([y, y1, y2]), true);
  backend.popMatrix();
}
