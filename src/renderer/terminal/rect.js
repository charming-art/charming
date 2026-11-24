import {paint} from "./paint.js";

export function terminal$rect({x, y, width, height, rotate, anchor, ...options}) {
  const backend = this._backend;
  if (!paint(this, options)) return;
  if (anchor === "center") ((x -= width / 2), (y -= height / 2));
  if (!rotate) return backend.rect(x, y, width, height);
  backend.pushMatrix();
  backend.translate(x + width / 2, y + height / 2);
  backend.rotate(rotate);
  backend.rect(-width / 2, -height / 2, width, height);
  backend.popMatrix();
}
