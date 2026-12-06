import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";

test("flow.node() returns null without a renderer", () => {
  assert.strictEqual(cm.flow().node(), null);
});

test("flow.node() returns the node of the renderer", () => {
  const svg = cm.svg({width: 10, height: 10});
  assert.strictEqual(cm.flow().renderer(svg).node(), svg.node());
  const canvas = cm.canvas({width: 10, height: 10});
  assert.strictEqual(cm.flow().renderer(canvas).node(), canvas.node());
});

test("flow.node() returns the node of the renderer of the root, from any flow of it", () => {
  const renderer = cm.svg({width: 10, height: 10});
  const root = cm.flow().renderer(renderer);
  const child = root.data([1, 2]).append(cm.circle, {r: 1});
  assert.strictEqual(child.node(), renderer.node());
});

test("flow.render().node() returns the node with the flow drawn", () => {
  const root = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  root.data([1, 2]).append(cm.circle, {x: (d) => d * 10, y: 10, r: 5});
  const node = root.render().node();
  assert.strictEqual(node.querySelectorAll("circle").length, 2);
});
