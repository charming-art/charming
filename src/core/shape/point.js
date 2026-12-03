import {primitive} from "./define.js";

function drawPoint(renderer, I, value) {
  const {x: X = [], y: Y = [], stroke: S = [], strokeWidth: SW = []} = value;
  for (const i of I) {
    renderer.point({
      x: X[i],
      y: Y[i],
      stroke: S[i],
      strokeWidth: SW[i],
    });
  }
}

export const point = primitive(drawPoint, {defined: ["x", "y"]});
