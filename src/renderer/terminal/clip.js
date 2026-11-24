import {coordinates, flatten} from "./flatten.js";

// Clips what's drawn next, until restore, to a rect {x, y, width, height}, or to a path {x, y, d}
// at x and y, in the current coordinates.
export function terminal$clip({x = 0, y = 0, width, height, d}) {
  const rings =
    d === undefined
      ? [
          [
            [x, y],
            [x + width, y],
            [x + width, y + height],
            [x, y + height],
          ],
        ]
      : flatten(d).rings;
  const [X, Y] = d === undefined ? coordinates(rings) : coordinates(rings, x, y);
  this._backend.clip(X, Y);
  return this;
}
