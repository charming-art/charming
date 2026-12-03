import assert from "node:assert";
import {test} from "vitest";
import {snapRange} from "../../../src/vis/transform/snap.js";

const linear = (domain) => ({resolved: "linear", domain});

test("snapRange(range) keeps the range without a resolution", () => {
  assert.deepStrictEqual(snapRange([0, 100], linear([0, 1]), {}, undefined), [0, 100]);
});

test("snapRange(range, scale, {band}) makes the step of bands whole, the longest that fits, aligned in the range", () => {
  // 26 bands with 0.1 of padding inside and out, in 616 pixels: a step of 23.6 pixels, made 18, as
  // 24 would grow the range past its margins.
  const band = {domain: Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ"), paddingInner: 0.1, paddingOuter: 0.1, align: 0.5};
  const [r0, r1] = snapRange([24, 640], {}, {band}, 6);
  const step = (r1 - r0) / 26.1;
  assert.strictEqual(Math.round(step * 1e6) / 1e6, 18);
  // Each gap between bands is centered on a cell's center, at 3 pixels into a cell of 6, so it shows.
  const gap = r0 + 0.1 * step - (0.1 * step) / 2;
  assert.ok(Math.abs((((gap % 6) + 6) % 6) - 3) < 1e-9, `${gap}`);
});

test("snapRange(range, scale, {band}) puts the edges of bands without padding on the boundaries of cells", () => {
  const band = {domain: ["a", "b", "c"], paddingInner: 0, paddingOuter: 0};
  const [r0, r1] = snapRange([5, 100], {}, {band}, 6);
  assert.strictEqual(r0 % 6, 0);
  assert.strictEqual(((r1 - r0) / 3) % 6, 0);
});

test("snapRange(range, scale, {band}) never grows the range, keeping the room of its margins", () => {
  // In 579 pixels, a step of 22.2: 24 would grow the range by 47 pixels, so it's 18.
  const band = {domain: Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ"), paddingInner: 0.1, paddingOuter: 0.1};
  const [r0, r1] = snapRange([41, 620], {}, {band}, 6);
  assert.strictEqual(Math.round(((r1 - r0) / 26.1) * 1e6) / 1e6, 18);
});

test("snapRange(range, scale, {band}) keeps the direction of a reversed range", () => {
  const band = {domain: ["a", "b", "c"], paddingInner: 0, paddingOuter: 0};
  const [r0, r1] = snapRange([100, 0], {}, {band}, 12);
  assert.ok(r0 > r1);
  assert.strictEqual((r0 - r1) / 3, 24);
});

test("snapRange(range, scale, {band}) keeps the range of flex bands, whose widths vary", () => {
  const band = {domain: ["a", "b"], flex: [1, 2]};
  assert.deepStrictEqual(snapRange([0, 100], {}, {band}, 6), [0, 100]);
});

test("snapRange(range, point scale) makes the step between points whole", () => {
  // Points 33.3 pixels apart: 30, as 36 would grow the range past its margins.
  const [r0, r1] = snapRange([0, 100], {resolved: "point", domain: ["a", "b", "c", "d"]}, {}, 6);
  assert.strictEqual((r1 - r0) / 3, 30);
});

test("snapRange(range, linear scale) makes the step between ticks whole, keeping the start on a step", () => {
  // A y range from 380 up to 20, of a domain [0, 0.127]: ticks every 0.02, about 57 pixels apart.
  const [r0, r1] = snapRange([380, 20], linear([0, 0.127]), {}, 12, {axis: "y"});
  assert.strictEqual(r0 % 12, 0);
  assert.ok(r1 > r0 - 360 - 12);
  const step = (0.02 / 0.127) * (r0 - r1);
  assert.ok(Math.abs(step / 12 - Math.round(step / 12)) < 1e-9, `${step} isn't a whole number of rows`);
});

test("snapRange(range, linear scale) follows the ticks given to the axis", () => {
  const [r0, r1] = snapRange([0, 100], linear([0, 10]), {}, 6, {axis: "x", ticks: 10});
  const step = (r1 - r0) / 10;
  assert.strictEqual(step % 6, 0);
});

test("snapRange(range, scale, {slots}) snaps the slots of a spread in chunks as bands", () => {
  // 21 rows of a waffle, in 360 pixels up from 380, on rows of 12: a row per slot.
  const slots = {domain: Array.from({length: 21}, (_, i) => i), paddingInner: 0.1, paddingOuter: 0.1, align: 0.5};
  const [r0, r1] = snapRange([380, 20], {}, {slots}, 12);
  assert.ok(r0 > r1);
  assert.strictEqual(Math.round(((r0 - r1) / 21.1) * 1e6) / 1e6, 12);
});
