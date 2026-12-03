import assert from "node:assert";
import {test} from "vitest";
import * as cm from "../../../src/index.js";
import {recorder} from "../../helpers.js";

const rows = [
  {a: 1, b: 10, s: "p"},
  {a: 2, b: 20, s: "q"},
];

function folded(build) {
  return build(cm.flow().data(rows))._values[0];
}

test("cm.fold({x: fields}) makes a row of each field of each row, at its name along x and its value along y", () => {
  const {value, group, I} = folded((flow) => flow.transform(cm.fold, {x: ["a", "b"]}));
  assert.deepStrictEqual(value.x, ["a", "a", "b", "b"]);
  assert.deepStrictEqual(value.y, [1, 2, 10, 20]);
  assert.deepStrictEqual(I, [0, 1, 2, 3]);
  // Each row keeps the row it came from as its datum, and z, which draws a line through its fields.
  assert.deepStrictEqual(group, [rows[0], rows[1], rows[0], rows[1]]);
  assert.deepStrictEqual(value.z, [0, 1, 0, 1]);
});

test("cm.fold({x: field}) folds a field given alone, by its name", () => {
  const flow = cm
    .flow()
    .data([{price: 1}, {price: 2}])
    .transform(cm.fold, {x: "price"});
  const {value} = flow._values[0];
  assert.deepStrictEqual(value.x, ["price", "price"]);
  assert.deepStrictEqual(value.y, [1, 2]);
});

test("cm.fold({y: fields}) makes the names of the fields categories of y, and their values x", () => {
  const {value} = folded((flow) => flow.transform(cm.fold, {y: ["a", "b"]}));
  assert.deepStrictEqual(value.y, ["a", "a", "b", "b"]);
  assert.deepStrictEqual(value.x, [1, 2, 10, 20]);
});

test("cm.fold repeats the channels encoded before, and keeps an encoded z", () => {
  const {value, hints} = folded((flow) =>
    flow.transform(cm.encode, {stroke: "s", z: "s"}).transform(cm.fold, {x: ["a", "b"]}),
  );
  assert.deepStrictEqual(value.stroke, ["p", "q", "p", "q"]);
  assert.deepStrictEqual(value.z, ["p", "q", "p", "q"]);
  assert.deepStrictEqual(hints.stroke, {label: "s"});
});

test("cm.fold records the fields as the categories of their position, in order, and as folded", () => {
  const context = folded((flow) => flow.transform(cm.encode, {y: "a"}).transform(cm.fold, {x: ["b", "a"]}));
  assert.deepStrictEqual(context.hints.x, {domain: ["b", "a"]});
  assert.deepStrictEqual(context.hints.y, {});
  assert.deepStrictEqual(context.folded, {key: "x", fields: ["b", "a"]});
  assert.ok(!("y" in context.accessors));
});

test("cm.fold folds the rows of a flow without channels encoded before, as cm.plane draws them", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const [shape, drawn] = recorder();
  root
    .data(rows)
    .transform(cm.fold, {x: ["a", "b"]})
    .transform(cm.plane)
    .add(shape);
  root.render();
  assert.deepStrictEqual(drawn, [[rows[0], rows[1], rows[0], rows[1]]]);
});

test("cm.fold without channels encoded before reads the options of shapes as an encoded flow does", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const selection = cm.selection();
  selection.set("a source", {datums: [rows[1]]});
  const [shape, drawn] = recorder();
  root
    .data(rows)
    .transform(cm.fold, {x: ["a", "b"]})
    .transform(cm.plane)
    .add(shape, {filter: selection});
  root.render();
  // The rows folded from the second row, and only those.
  assert.deepStrictEqual(drawn, [[rows[1], rows[1]]]);
});

test("cm.fold throws for fields along both x and y, or none", () => {
  assert.throws(() => folded((flow) => flow.transform(cm.fold, {x: ["a"], y: ["b"]})), /invalid fold: x and y/);
  assert.throws(() => folded((flow) => flow.transform(cm.fold, {})), /missing fields: x or y/);
  // The fields are a field, or a list of them.
  for (const x of [null, 1, {}]) assert.throws(() => folded((flow) => flow.transform(cm.fold, {x})), /invalid fold/);
});
