import {cellsOf} from "./paint.js";
import {coordinates, flatten} from "./flatten.js";

// A path, its commands or an SVG path string, at x and y. Its fill fills its rings, closed or not,
// as on Canvas; its stroke outlines them if they're all closed, and follows them otherwise.
export function terminal$path({x = 0, y = 0, d, ...options}) {
  const [f, s] = cellsOf(this, options);
  if (!f && !s) return;
  const {rings, closed} = flatten(d);
  if (!rings.length) return;
  const [X, Y] = coordinates(rings, x, y);
  const backend = this._backend;
  if (f) {
    backend.fill(...f);
    if (s && closed) backend.stroke(...s);
    else backend.noStroke();
    backend.polygon(X, Y, true);
  }
  if (s && !(f && closed)) {
    backend.noFill();
    backend.stroke(...s);
    backend.polygon(X, Y, closed);
  }
}
