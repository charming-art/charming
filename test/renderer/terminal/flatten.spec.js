import assert from "node:assert";
import {test} from "vitest";
import {coordinates, flatten, parsePath} from "../../../src/renderer/terminal/flatten.js";

test("parsePath(d) parses commands, and repeats a command whose numbers repeat", () => {
  assert.deepStrictEqual(parsePath("M0,0L1,2 3,4Z"), [["M", 0, 0], ["L", 1, 2], ["L", 3, 4], ["Z"]]);
  assert.deepStrictEqual(parsePath("M0 0 1 1h2v-1e1"), [
    ["M", 0, 0],
    ["L", 1, 1],
    ["h", 2],
    ["v", -10],
  ]);
});

test("flatten(d) returns the rings of a path and whether they're all closed", () => {
  const {rings, closed} = flatten("M0,0L2,0L2,2Z");
  assert.deepStrictEqual(rings, [
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 0],
    ],
  ]);
  assert.strictEqual(closed, true);
  assert.strictEqual(flatten("M0,0L2,0").closed, false);
});

test("flatten(d) reads commands as arrays, and relative commands", () => {
  const {rings} = flatten([["M", 1, 1], ["l", 2, 0], ["v", 2], ["H", 0], ["z"]]);
  assert.deepStrictEqual(rings, [
    [
      [1, 1],
      [3, 1],
      [3, 3],
      [0, 3],
      [1, 1],
    ],
  ]);
});

test("flatten(d) splits subpaths into rings", () => {
  const {rings, closed} = flatten("M0,0L1,0L1,1ZM5,5L6,5L6,6Z");
  assert.strictEqual(rings.length, 2);
  assert.strictEqual(closed, true);
});

test("flatten(d) samples curves through their ends", () => {
  const [cubic] = flatten("M0,0C0,10,10,10,10,0").rings;
  assert.deepStrictEqual(cubic.at(-1), [10, 0]);
  assert.ok(cubic.length > 8);
  // Through its middle, at t = 0.5.
  const [quadratic] = flatten("M0,0Q5,10,10,0").rings;
  assert.ok(quadratic.some(([x, y]) => x === 5 && y === 5));
});

test("flatten(d) samples an arc on its circle", () => {
  const [ring] = flatten("M10,0A10,10,0,0,1,-10,0").rings;
  for (const [x, y] of ring) assert.ok(Math.abs(Math.hypot(x, y) - 10) < 1e-9);
  // Clockwise in screen coordinates, through the bottom.
  assert.ok(ring.some(([, y]) => y > 9.9));
});

test("coordinates(rings) joins rings with NaN, offset by dx and dy", () => {
  const rings = [
    [
      [0, 0],
      [1, 0],
    ],
    [[2, 2]],
  ];
  const [X, Y] = coordinates(rings, 10, 20);
  assert.deepStrictEqual(Array.from(X), [10, 11, NaN, 12]);
  assert.deepStrictEqual(Array.from(Y), [20, 20, NaN, 22]);
});

test("parsePath(d) keeps repeating a command through numbers with exponents", () => {
  assert.deepStrictEqual(parsePath("M0,0L10,0 1e-7,10 5,5"), [
    ["M", 0, 0],
    ["L", 10, 0],
    ["L", 1e-7, 10],
    ["L", 5, 5],
  ]);
});
