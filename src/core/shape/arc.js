import {center} from "./box.js";
import {primitive} from "./define.js";

// An arc around x and y, of radius r, from its start angle to its end angle, clockwise from 12
// o'clock, like d3.arc, a full turn by default: a disk, a wedge, or a ring with an inner radius, such
// as a half circle from -π/2 to π/2. padAngle and cornerRadius are those of d3.arc, and sweep draws a
// fraction of it from its start angle, such as enter: {sweep: 0} for an arc that opens like a wheel.
// Like cm.circle, it's centered in a box from x to x1 and from y to y1, if given. Without a radius,
// it throws an error, as it would draw nothing, such as an arc of cm.polar from before cm.wedge.
function centered(value, options) {
  return center(value, options).value;
}

function drawArc(renderer, I, value, options) {
  if (value.r === undefined) throw new Error("missing channel: r; the wedges of cm.polar are cm.wedge");
  value = centered(value, options);
  const {
    x: X = [],
    y: Y = [],
    r: R = [],
    innerRadius: IR = [],
    startAngle: SA = [],
    endAngle: EA = [],
    padAngle: PA = [],
    cornerRadius: CR = [],
    sweep: SP = [],
    fill: F = [],
    stroke: S = [],
    fillOpacity: FO = [],
    strokeOpacity: SO = [],
    strokeWidth: SW = [],
  } = value;
  for (const i of I) {
    renderer.arc({
      x: X[i],
      y: Y[i],
      outerRadius: R[i],
      innerRadius: IR[i] ?? 0,
      startAngle: SA[i] ?? 0,
      endAngle: EA[i] ?? 2 * Math.PI,
      padAngle: PA[i] ?? 0,
      cornerRadius: CR[i] ?? 0,
      ...(SP[i] !== undefined && {sweep: SP[i]}),
      fill: F[i],
      stroke: S[i],
      fillOpacity: FO[i],
      strokeOpacity: SO[i],
      strokeWidth: SW[i],
    });
  }
}

export const arc = primitive(drawArc, {
  defined: ["x", "y", "r", "innerRadius", "startAngle", "endAngle"],
  prepare: centered,
});
