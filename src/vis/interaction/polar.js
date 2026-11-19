import {polarPoint} from "../transform/scales.js";

const tau = 2 * Math.PI;

// Whether a frame is polar, such as cm.polar's, whose rows are at angles and radii.
export function isPolar(frame) {
  return frame?.type === "polar";
}

// The angle of a point around the center of a polar frame, like polarPoint's: clockwise from 12
// o'clock, from the start angle of the frame, within a turn of it.
export function angleOf({cx, cy, startAngle = 0}, [px, py]) {
  const a = Math.atan2(px - cx, cy - py);
  return startAngle + ((((a - startAngle) % tau) + tau) % tau);
}

// The distance in radians from an angle to a range of angles, zero inside it, across turns.
export function angleGap(a, a0, a1) {
  let min = Infinity;
  for (const b of [a - tau, a, a + tau]) {
    if (b >= a0 && b <= a1) return 0;
    min = Math.min(min, Math.abs(b - a0), Math.abs(b - a1));
  }
  return min;
}

// The wedge of each row of a polar frame: its range of angles, from x to x1, and of radii, from y to
// y1, such as a slice of a pie or a petal of a rose; a row without a range, such as the vertex of a
// radial line, is a point. Its middle, at its middle angle and radius, is where it's pointed at.
export function wedgesOf(I, {x: X = [], x1: X1, y: Y = [], y1: Y1}, frame, [ox, oy]) {
  return I.map((i) => {
    const a = X[i] ?? 0;
    const r = Y[i] ?? 0;
    const a1 = X1 ? X1[i] : a;
    const r1 = Y1 ? Y1[i] : r;
    const [x, y] = polarPoint(frame, (r + r1) / 2, (a + a1) / 2);
    return {
      i,
      a0: Math.min(a, a1),
      a1: Math.max(a, a1),
      r0: Math.min(r, r1),
      r1: Math.max(r, r1),
      x: ox + x,
      y: oy + y,
      // Its box is its middle, for what tests boxes, such as a brush's rows.
      x0: ox + x,
      x1: ox + x,
      y0: oy + y,
      y1: oy + y,
    };
  });
}

// The distances from the pointer to a wedge and to its middle, weighted along the angle, by the arc
// at the pointer's radius, and along the radius: zero inside the wedge, so that the slice under the
// pointer is picked rather than another whose middle is nearer.
export function wedgeDistance(frame, [ox, oy], point, wedge, [ka, kr]) {
  const center = {...frame, cx: frame.cx + ox, cy: frame.cy + oy};
  const a = angleOf(center, point);
  const r = Math.hypot(point[0] - center.cx, point[1] - center.cy);
  const along = (a0, a1, r0, r1) =>
    Math.hypot(ka * angleGap(a, a0, a1) * r, kr * (r < r0 ? r0 - r : r > r1 ? r - r1 : 0));
  const middle = (wedge.a0 + wedge.a1) / 2;
  const radius = (wedge.r0 + wedge.r1) / 2;
  return [along(wedge.a0, wedge.a1, wedge.r0, wedge.r1), along(middle, middle, radius, radius)];
}
