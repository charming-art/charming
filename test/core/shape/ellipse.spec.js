import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";

// Renders ellipses with SVG and returns their [cx, cy, rx, ry].
function ellipses(data, options) {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root.data(data).append(cm.ellipse, options);
  root.render();
  return Array.from(renderer.node().querySelectorAll("ellipse"), (e) =>
    ["cx", "cy", "rx", "ry"].map((k) => +e.getAttribute(k)),
  );
}

test("cm.ellipse draws ellipses at x and y with radii rx and ry", () => {
  assert.deepStrictEqual(ellipses([1], {x: 10, y: 20, rx: 5, ry: 3}), [[10, 20, 5, 3]]);
});

test("cm.ellipse fills the box from x to x1 and y to y1 without rx and ry", () => {
  assert.deepStrictEqual(ellipses([1], {x: 10, x1: 30, y: 20, y1: 60}), [[20, 40, 10, 20]]);
  // In either order, like cm.rect.
  assert.deepStrictEqual(ellipses([1], {x: 30, x1: 10, y: 60, y1: 20}), [[20, 40, 10, 20]]);
});

test("cm.ellipse keeps its radii rx and ry in the box", () => {
  assert.deepStrictEqual(ellipses([1], {x: 10, x1: 30, y: 20, y1: 60, rx: 3}), [[20, 40, 3, 20]]);
  assert.deepStrictEqual(ellipses([1], {x: 10, x1: 30, y: 20, y1: 60, ry: 4}), [[20, 40, 10, 4]]);
});

test("cm.ellipse spans a box along one position, with the other radius given or the same", () => {
  assert.deepStrictEqual(ellipses([1], {x: 10, x1: 30, y: 50}), [[20, 50, 10, 10]]);
  assert.deepStrictEqual(ellipses([1], {x: 50, y: 20, y1: 60}), [[50, 40, 20, 20]]);
  assert.deepStrictEqual(ellipses([1], {x: 10, x1: 30, y: 50, ry: 4}), [[20, 50, 10, 4]]);
});

test("cm.ellipse doesn't draw rows with a missing position or radius, like Plot", () => {
  const data = [
    {x: 10, rx: 2},
    {x: null, rx: 2},
    {x: NaN, rx: 2},
    {x: 20, rx: undefined},
    {x: 30, rx: 3},
  ];
  assert.deepStrictEqual(ellipses(data, {x: (d) => d.x, y: 0, rx: (d) => d.rx, ry: 1}), [
    [10, 0, 2, 1],
    [30, 0, 3, 1],
  ]);
});

test("cm.ellipse with one radius is a circle", () => {
  assert.deepStrictEqual(ellipses([1], {x: 50, y: 50, rx: 20}), [[50, 50, 20, 20]]);
  assert.deepStrictEqual(ellipses([1], {x: 50, y: 50, ry: 10}), [[50, 50, 10, 10]]);
});

test("cm.ellipse and cm.circle draw nothing for a negative radius with canvas, rather than throwing", () => {
  const renderer = cm.canvas({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root.append(cm.ellipse, {x: 10, y: 10, rx: -3, ry: 2});
  root.append(cm.circle, {x: 10, y: 10, r: -3});
  root.append(cm.ellipse, {x: 50, y: 40, rx: 30, ry: 10});
  root.render();
  const commands = renderer.node().toString();
  assert.doesNotMatch(commands, /arc, /);
  assert.match(commands, /ellipse, 50, 40, 30, 10, /);
  assert.strictEqual(commands.match(/ellipse, /g).length, 1);
});
