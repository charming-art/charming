import {append, paint} from "./create.js";

export function svg$ellipse({x = 0, y = 0, rx = 0, ry = 0, ...options}) {
  append(this, "ellipse", {cx: x, cy: y, rx, ry, ...paint(options)});
  return this;
}
