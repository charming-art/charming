import {paint} from "./paint.js";

export function terminal$line({x, y, x1, y1, stroke, strokeOpacity, rotate, transformOrigin = "start"}) {
  const backend = this._backend;
  if (!paint(this, {stroke, strokeOpacity})) return;
  if (!rotate) return backend.line(x, y, x1, y1);
  const [mx, my] =
    transformOrigin === "center" ? [(x + x1) / 2, (y + y1) / 2] : transformOrigin === "end" ? [x1, y1] : [x, y];
  backend.pushMatrix();
  backend.translate(mx, my);
  backend.rotate(rotate);
  backend.line(x - mx, y - my, x1 - mx, y1 - my);
  backend.popMatrix();
}
