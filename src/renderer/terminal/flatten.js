// The number of numbers each path command takes.
const arity = {m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0};

// Parses an SVG path string into commands, such as [["M", 0, 0], ["L", 10, 0], ["Z"]]. A command
// whose numbers repeat repeats, and the pairs after a move are lines, as in SVG.
export function parsePath(d) {
  const commands = [];
  const tokens = `${d}`.match(/[a-df-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  let i = 0;
  while (i < tokens.length) {
    const c = tokens[i++];
    const n = arity[c.toLowerCase()];
    if (n === undefined) continue; // A number without a command.
    if (n === 0) {
      commands.push([c]);
      continue;
    }
    let first = true;
    do {
      const args = tokens.slice(i, i + n).map(Number);
      if (args.length < n) return commands;
      i += n;
      commands.push([first ? c : c === "M" ? "L" : c === "m" ? "l" : c, ...args]);
      first = false;
    } while (i < tokens.length && !/^[a-df-z]$/i.test(tokens[i]));
  }
  return commands;
}

function cubic(points, x0, y0, x1, y1, x2, y2, x3, y3, n = 16) {
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    points.push([
      u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
      u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
    ]);
  }
}

function quadratic(points, x0, y0, x1, y1, x2, y2, n = 12) {
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    points.push([u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2]);
  }
}

// An elliptical arc from x1, y1 to x2, y2, sampled from its center parameterization.
// @see https://www.w3.org/TR/SVG11/implnote.html#ArcConversionEndpointToCenter
function arc(points, x1, y1, rx, ry, rotation, largeArc, sweep, x2, y2) {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return points.push([x2, y2]);
  const phi = (rotation * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const scale = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (scale > 1) [rx, ry] = [rx * Math.sqrt(scale), ry * Math.sqrt(scale)];
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angle = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const theta = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  else if (sweep && delta < 0) delta += 2 * Math.PI;
  const n = Math.max(4, Math.ceil(Math.abs(delta) / (Math.PI / 24)));
  for (let k = 1; k <= n; k++) {
    const a = theta + (delta * k) / n;
    const ex = rx * Math.cos(a);
    const ey = ry * Math.sin(a);
    points.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
  }
}

// The rings of a path, its commands or an SVG path string, as points with curves and arcs sampled,
// and whether every ring is closed. A closed ring ends at its start.
export function flatten(d) {
  const commands = typeof d === "string" ? parsePath(d) : (d ?? []);
  const rings = [];
  let points = null;
  let closed = true;
  // The current point, the start of the ring, and the last control point.
  let [px, py, sx, sy, cx, cy] = [0, 0, 0, 0, 0, 0];
  let previous;
  const end = (close) => {
    if (points && points.length) {
      if (close) points.push([sx, sy]);
      else if (points.length > 1) closed = false;
      rings.push(points);
    }
    points = null;
  };
  for (const [c, ...args] of commands) {
    const relative = c === c.toLowerCase();
    const C = c.toUpperCase();
    const ox = relative ? px : 0;
    const oy = relative ? py : 0;
    if (C === "M") {
      end(false);
      px = sx = args[0] + ox;
      py = sy = args[1] + oy;
      points = [[px, py]];
    } else if (C === "Z") {
      end(true);
      [px, py] = [sx, sy];
    } else {
      points ??= [[px, py]];
      if (C === "L" || C === "H" || C === "V") {
        if (C !== "V") px = args[0] + ox;
        if (C !== "H") py = args[C === "L" ? 1 : 0] + oy;
        points.push([px, py]);
      } else if (C === "C" || C === "S") {
        const [x1, y1] =
          C === "C" ? [args[0] + ox, args[1] + oy] : /^[cs]$/i.test(previous) ? [2 * px - cx, 2 * py - cy] : [px, py];
        const k = C === "C" ? 2 : 0;
        cx = args[k] + ox;
        cy = args[k + 1] + oy;
        const x = args[k + 2] + ox;
        const y = args[k + 3] + oy;
        cubic(points, px, py, x1, y1, cx, cy, x, y);
        [px, py] = [x, y];
      } else if (C === "Q" || C === "T") {
        if (C === "Q") [cx, cy] = [args[0] + ox, args[1] + oy];
        else [cx, cy] = /^[qt]$/i.test(previous) ? [2 * px - cx, 2 * py - cy] : [px, py];
        const x = args[C === "Q" ? 2 : 0] + ox;
        const y = args[C === "Q" ? 3 : 1] + oy;
        quadratic(points, px, py, cx, cy, x, y);
        [px, py] = [x, y];
      } else if (C === "A") {
        const [rx, ry, rotation, largeArc, sweep, x, y] = args;
        arc(points, px, py, rx, ry, rotation, +largeArc, +sweep, x + ox, y + oy);
        [px, py] = [x + ox, y + oy];
      }
    }
    previous = c;
  }
  end(false);
  return {rings, closed: closed && rings.length > 0};
}

// Rings as the arrays of x and y that the backend takes, with NaN between rings.
export function coordinates(rings, dx = 0, dy = 0) {
  const X = [];
  const Y = [];
  for (const ring of rings) {
    if (X.length) (X.push(NaN), Y.push(NaN));
    for (const [x, y] of ring) (X.push(x + dx), Y.push(y + dy));
  }
  return [new Float64Array(X), new Float64Array(Y)];
}
