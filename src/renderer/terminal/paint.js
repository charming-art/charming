import {cellOf} from "./cell.js";

// The cells of a fill and a stroke, with their opacities blended into the background.
export function cellsOf(renderer, {fill, stroke, fillOpacity, strokeOpacity}) {
  const {background} = renderer._props;
  return [
    cellOf(fill, "fill", undefined, fillOpacity, background),
    cellOf(stroke, "stroke", undefined, strokeOpacity, background),
  ];
}

// Sets the fill and the stroke of the backend, and returns whether anything is drawn.
export function paint(renderer, options) {
  const backend = renderer._backend;
  const [f, s] = cellsOf(renderer, options);
  if (f) backend.fill(...f);
  else backend.noFill();
  if (s) backend.stroke(...s);
  else backend.noStroke();
  return !!(f || s);
}
