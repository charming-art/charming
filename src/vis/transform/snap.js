import {scaleLinear, scaleUtc} from "d3-scale";

// Snaps the range of a position to the resolution of its renderer, the smallest step it draws in
// its units, such as a cell of the terminal, 6 pixels wide, so that what repeats along the position
// repeats in whole steps and looks the same each time: the bands of a spread, the points of a
// discrete scale, and the ticks of a continuous one. Otherwise a band 23.7 pixels wide, on cells of
// 6, is 4 cells or 3, and grid lines 2.3 rows apart are 2 rows apart or 3. Of the lengths of whole
// steps, the range takes the longest that fits it, so that it keeps the room of its margins: bands
// stay aligned in the frame, and a continuous scale keeps its start, such as the baseline of bars,
// on a step. Without a resolution, the range is kept.
export function snapRange(range, scale, hint, resolution, {axis, ticks} = {}) {
  if (!(resolution > 0)) return range;
  const [r0, r1] = range;
  const length = Math.abs(r1 - r0);
  const sign = r1 < r0 ? -1 : 1;
  const snap = (v) => Math.round(v / resolution) * resolution;
  // The lengths of a range of n steps, each a whole number of steps of the resolution, down and up.
  const lengthsOf = (step, n) =>
    [Math.floor(step / resolution), Math.ceil(step / resolution)]
      .filter((k) => k >= 1)
      .map((k) => ({step: k * resolution, length: k * resolution * n}));
  // The longest length that fits the range, up to a hair over it, from rounding.
  const nearest = (candidates) => {
    let best;
    for (const c of candidates) {
      if (c.length > length + 1e-6) continue;
      if (!best || c.length > best.length) best = c;
    }
    return best?.length;
  };
  const centered = (snapped, align) => {
    const start = snap(Math.min(r0, r1) + (length - snapped) * align);
    return sign > 0 ? [start, start + snapped] : [start + snapped, start];
  };
  // The slots of a spread in chunks, such as the rows of a waffle, are laid out as bands are.
  const band = hint.band ?? hint.slots;
  if (band) {
    // A flex band's width varies by category, so it has no step to snap.
    if (band.flex) return range;
    const {domain, paddingInner = 0, paddingOuter = 0, align = 0.5} = band;
    const n = domain.length - paddingInner + 2 * paddingOuter;
    if (!(n > 0)) return range;
    const snapped = nearest(lengthsOf(length / n, n));
    if (!snapped) return range;
    // A cell is drawn if a shape covers its center, so the bands start alike on the cells: with
    // padding, each gap between bands is centered on a cell's center, so that it shows, as a cell;
    // without, the bands meet on the boundaries of cells.
    const step = snapped / n;
    const edge = paddingOuter * step;
    const at = paddingInner > 0 ? edge - (paddingInner * step) / 2 - resolution / 2 : edge;
    const start = snap(Math.min(r0, r1) + (length - snapped) * align + at) - at;
    return sign > 0 ? [start, start + snapped] : [start + snapped, start];
  }
  const {resolved, domain} = scale;
  if (resolved === "point") {
    const n = domain.length - 1;
    if (!(n > 0)) return range;
    const snapped = nearest(lengthsOf(length / n, n));
    return snapped ? centered(snapped, 0.5) : range;
  }
  if (resolved !== "linear" && resolved !== "utc") return range;
  // The steps of ticks near those the axis draws, one per 80 pixels on x and 35 on y, unless their
  // count is given, each made whole: a candidate if the axis draws that step on the new range, and
  // its ticks are no closer than 2 steps on y, nor than 60 pixels on x, for their labels.
  const [d0, d1] = domain.map(Number);
  if (d1 === d0) return range;
  const ticker = (resolved === "utc" ? scaleUtc : scaleLinear)().domain(domain);
  const spacing = axis === "x" ? 80 : 35;
  const countOf = (length) => (typeof ticks === "number" ? ticks : length / spacing);
  const stepOf = (count) => {
    const T = ticker.ticks(count).map(Number);
    return T.length < 2 ? NaN : T[1] - T[0];
  };
  const least = typeof ticks === "number" ? 0 : axis === "x" ? 60 : 2 * resolution;
  const counts = typeof ticks === "number" ? [ticks] : [0.5, 0.75, 1, 1.5, 2].map((k) => (k * length) / spacing);
  const candidates = [];
  for (const count of counts) {
    const value = stepOf(count);
    if (!(value > 0)) continue;
    const n = Math.abs(d1 - d0) / value;
    for (const c of lengthsOf(length / n, n)) {
      if (c.step >= least && stepOf(countOf(c.length)) === value) candidates.push(c);
    }
  }
  const snapped = nearest(candidates);
  if (!snapped) return range;
  const start = snap(r0);
  return [start, start + sign * snapped];
}
