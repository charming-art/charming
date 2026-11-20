import {primitive} from "./define.js";

const defaults = {
  stroke: "#000",
  strokeWidth: 1,
};

function drawLink(renderer, I, value) {
  const {
    x: X,
    y: Y,
    x1: X1,
    y1: Y1,
    stroke: S = [],
    strokeOpacity: SO = [],
    strokeWidth: SW = [],
    strokeCap: SC = [],
    rotate: R = [],
    transformOrigin: TO = [],
  } = value;
  for (const i of I) {
    renderer.line({
      ...defaults,
      x: X[i],
      y: Y[i],
      x1: X1[i],
      y1: Y1[i],
      rotate: R[i],
      transformOrigin: TO[i],
      ...(S[i] && {stroke: S[i]}),
      ...(SO[i] !== undefined && {strokeOpacity: SO[i]}),
      ...(SW[i] && {strokeWidth: SW[i]}),
      ...(SC[i] && {strokeCap: SC[i]}),
    });
  }
}

export const link = primitive(drawLink, {defined: ["x", "y", "x1", "y1"]});
