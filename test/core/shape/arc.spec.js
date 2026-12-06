import assert from "node:assert";
import {test} from "vitest";
import * as cm from "../../../src/index.js";

// Renders arcs with SVG and returns the d of their paths.
function arcs(data, options) {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root.data(data).append(cm.arc, options);
  root.render();
  return Array.from(renderer.node().querySelectorAll("path"), (p) => p.getAttribute("d"));
}

// The numbers of a path, rounded.
const numbers = (d) => d.match(/-?[\d.]+(e-?\d+)?/g).map((v) => Math.round(+v * 100) / 100);

test("cm.arc draws a wedge around x and y with a radius r, from startAngle to endAngle, clockwise from 12 o'clock", () => {
  // A quarter from 12 to 3 o'clock: from the top, along the arc, to the right, and back to the center.
  const [d] = arcs([1], {x: 50, y: 50, r: 10, startAngle: 0, endAngle: Math.PI / 2});
  assert.deepStrictEqual(numbers(d), [0, -10, 10, 10, 0, 0, 1, 10, 0, 0, 0]);
});

test("cm.arc draws a ring with an inner radius", () => {
  const [d] = arcs([1], {x: 0, y: 0, r: 10, innerRadius: 5, startAngle: 0, endAngle: Math.PI / 2});
  // Out along the outer radius, then back along the inner one.
  assert.match(d, /^M0,-10A10,10,0,0,1,10,0L5,0A5,5,0,0,0,0,-5Z$/);
});

test("cm.arc is placed at x and y", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root.append(cm.arc, {x: 30, y: 40, r: 10, startAngle: -Math.PI / 2, endAngle: Math.PI / 2});
  root.render();
  const path = renderer.node().querySelector("path");
  assert.match(path.closest("[transform]").getAttribute("transform"), /translate\(30,\s*40\)/);
});

test("cm.arc doesn't draw rows with a missing position, radius or angle, like Plot", () => {
  const data = [{r: 2}, {r: null}, {r: NaN}, {r: 3}];
  assert.strictEqual(arcs(data, {x: 0, y: 0, r: (d) => d.r, startAngle: 0, endAngle: 1}).length, 2);
});

test("cm.arc throws an error without a radius, as it would draw nothing", () => {
  assert.throws(() => arcs([1], {x: 0, y: 0, startAngle: 0, endAngle: 1}), /missing channel: r/);
});

test("cm.arc doesn't draw rows with a missing inner radius, when bound", () => {
  const data = [{hole: 2}, {hole: NaN}];
  const options = {x: 0, y: 0, r: 10, innerRadius: (d) => d.hole, startAngle: 0, endAngle: 1};
  assert.strictEqual(arcs(data, options).length, 1);
});

test("cm.arc is centered in the box from x to x1 and y to y1", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root.append(cm.arc, {x: 10, x1: 30, y: 20, y1: 60, r: 5, startAngle: 0, endAngle: 1});
  root.render();
  const path = renderer.node().querySelector("path");
  assert.match(path.closest("[transform]").getAttribute("transform"), /translate\(20,\s*40\)/);
});
