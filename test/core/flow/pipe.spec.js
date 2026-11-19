import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";

test("flow.pipe(fn, ...params) calls fn with the flow and params, and returns what it returns", () => {
  const flow = cm.flow();
  const calls = [];
  const result = {};
  assert.strictEqual(
    flow.pipe((...args) => (calls.push(args), result), 1, 2),
    result,
  );
  assert.deepStrictEqual(calls, [[flow, 1, 2]]);
});

test("flow.pipe(fn) chains the flow fn builds", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const dots = (flow, r) => flow.append(cm.g).append(cm.circle, {x: 0, y: 0, r});
  root.data([0]).pipe(dots, 3).append(cm.circle, {x: 0, y: 0, r: 1});
  root.render();
  assert.deepStrictEqual(
    Array.from(renderer.node().querySelectorAll("circle"), (c) => c.getAttribute("r")),
    ["3", "1"],
  );
});
