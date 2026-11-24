import {backgroundOf} from "./cell.js";

// Clears the grid to a background, a color or the background of a cell.
export function terminal$clear({fill = "#000"} = {}) {
  this._props.background = backgroundOf(fill);
  return this.erase();
}
