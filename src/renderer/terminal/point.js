import {cellOf} from "./cell.js";

export function terminal$point({x, y, stroke, strokeOpacity}) {
  const s = cellOf(stroke, "stroke", undefined, strokeOpacity, this._props.background);
  if (!s) return;
  this._backend.noFill();
  this._backend.stroke(...s);
  this._backend.point(x, y);
}
