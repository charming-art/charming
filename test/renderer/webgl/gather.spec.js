import assert from "node:assert";
import {test} from "vitest";
import {gather} from "../../../src/renderer/webgl/gather.js";

test("gather(I, value, data) keeps the values of every row, in order", () => {
  const I = [0, 1];
  const value = {x: [1, 2]};
  const data = ["a", "b"];
  const [J, V, D] = gather(I, value, data);
  assert.strictEqual(J, I);
  assert.strictEqual(V, value);
  assert.strictEqual(D, data);
});

test("gather(I, value, data) gathers the values and data of the rows I, for instanced draws", () => {
  const glsl = () => "";
  const [J, V, D] = gather([0, 2], {x: [1, NaN, 3], fill: glsl, count: 4}, ["a", "b", "c"]);
  assert.deepStrictEqual(J, [0, 1]);
  assert.deepStrictEqual(V, {x: [1, 3], fill: glsl, count: 4});
  assert.deepStrictEqual(D, ["a", "c"]);
});
