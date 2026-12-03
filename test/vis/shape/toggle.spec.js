import assert from "node:assert";
import {afterEach, beforeEach, test, vi} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {recorder} from "../../helpers.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function event(node, type, clientX, clientY, shiftKey = false) {
  node.dispatchEvent(new MouseEvent(type, {clientX, clientY, shiftKey}));
  vi.runAllTimers();
}

function click(node, x, y, shift) {
  event(node, "pointerdown", x, y, shift);
  event(node, "pointerup", x, y, shift);
}

// Points in a 100 × 100 plane without margins, x and y from 0 to 10, with a toggle and a shape that
// records the data of the rows it draws, those the selection chooses, each time it's drawn.
const points = [
  {x: 1, y: 1, s: "a"},
  {x: 5, y: 5, s: "a"},
  {x: 9, y: 9, s: "b"},
];

function chart(data = points, {channels = {x: "x", y: "y", fill: "s"}, extra, ...options} = {}) {
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const [shape, drawn] = recorder();
  const root = cm.flow().renderer(renderer);
  const flow = root
    .data(data)
    .transform(cm.encode, channels)
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(shape, {filter: selection})
    .add(cm.toggle, {as: selection, ...options});
  extra?.(flow, selection);
  root.render();
  return {node: renderer.node(), selection, drawn};
}

test("cm.toggle selects the row clicked, and nothing farther than maxDistance pixels from it", () => {
  const {node, drawn} = chart();
  click(node, 51, 50);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
  click(node, 10, 89);
  assert.deepStrictEqual(drawn.at(-1), [points[0]]);
  // A click on nothing clears.
  click(node, 30, 30);
  assert.deepStrictEqual(drawn.at(-1), []);
});

test("cm.toggle with shift adds the row clicked to those selected, or removes it", () => {
  const {node, drawn} = chart();
  click(node, 50, 50);
  click(node, 90, 10, true);
  assert.deepStrictEqual(drawn.at(-1), [points[1], points[2]]);
  click(node, 50, 50, true);
  assert.deepStrictEqual(drawn.at(-1), [points[2]]);
});

test("cm.toggle clears the selection on a click on the row selected alone", () => {
  const {node, drawn} = chart();
  click(node, 50, 50);
  click(node, 50, 50);
  assert.deepStrictEqual(drawn.at(-1), []);
});

test("cm.toggle with shared selects every row that shares the value of that channel with the row clicked", () => {
  const {node, drawn} = chart(points, {shared: "fill"});
  click(node, 10, 90);
  assert.deepStrictEqual(drawn.at(-1), [points[0], points[1]]);
  click(node, 90, 10, true);
  assert.deepStrictEqual(drawn.at(-1), points);
});

test("cm.toggle selects a row by its key, if it has one", () => {
  const data = points.map((d, i) => ({...d, id: `p${i}`}));
  const {node, selection} = chart(data, {channels: {x: "x", y: "y", key: "id"}});
  click(node, 50, 50);
  assert.strictEqual(selection.test({key: "p1", datum: {}}), true);
});

test("cm.toggle doesn't take a drag for a click, nor does a brush on the same chart take a click for a drag", () => {
  const {node, drawn} = chart(points, {
    extra: (flow, selection) => flow.add(cm.brush, {as: selection, source: "brush"}),
  });
  // A drag brushes the middle point.
  event(node, "pointerdown", 40, 60);
  event(node, "pointermove", 60, 40);
  event(node, "pointerup", 60, 40);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
  // A click selects the point clicked, the latest clause, and clears the brush.
  click(node, 90, 10);
  assert.deepStrictEqual(drawn.at(-1), [points[2]]);
  assert.strictEqual(node.querySelectorAll("rect").length, 0);
});

test("cm.toggle in cm.polar selects the slice clicked", () => {
  const renderer = cm.svg({width: 200, height: 200});
  const selection = cm.selection();
  const slices = [
    {name: "a", v: 1},
    {name: "b", v: 1},
    {name: "c", v: 2},
  ];
  const root = cm.flow().renderer(renderer);
  root
    .data(slices)
    .transform(cm.encode, {x: "v", fill: "name"})
    .transform(cm.stackX)
    .transform(cm.polar, {margin: 0})
    .add(cm.toggle, {as: selection});
  root.render();
  click(renderer.node(), 150, 150);
  assert.deepStrictEqual(
    slices.map((datum) => selection.test({datum})),
    [false, true, false],
  );
});

test("cm.toggle clears the selection on a double-click, and a brush on the same chart keeps its extent", () => {
  const {node, drawn} = chart(points, {extra: (flow) => flow.add(cm.brush, {as: cm.selection()})});
  click(node, 50, 50);
  click(node, 90, 10, true);
  assert.deepStrictEqual(drawn.at(-1), [points[1], points[2]]);
  // A brush, dragged off the points.
  event(node, "pointerdown", 20, 20);
  event(node, "pointermove", 30, 30);
  event(node, "pointerup", 30, 30);
  assert.strictEqual(node.querySelectorAll("rect").length, 1);
  event(node, "dblclick", 70, 70);
  assert.deepStrictEqual(drawn.at(-1), []);
  assert.strictEqual(node.querySelectorAll("rect").length, 1);
});

test("cm.toggle doesn't take for a click a release after the pointer left the chart, without a press of its own", () => {
  const {node, drawn} = chart();
  // Pressed on a point, the pointer leaves the chart, where it's released, unseen.
  event(node, "pointerdown", 50, 50);
  event(node, "pointerleave", 0, 0);
  // Later, pressed outside the chart, and released on it, where the first press was.
  event(node, "pointerup", 50, 50);
  assert.deepStrictEqual(drawn.at(-1), []);
});

test("cm.toggle takes neither a short drag of a brush, nor a release of another button, for a click", () => {
  const {node, drawn, selection} = chart(points, {
    extra: (flow, selection) => flow.add(cm.brush, {as: selection, source: "brush"}),
  });
  click(node, 50, 50);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
  // A 2px drag brushes nothing, and isn't a click on the last point, 2.8px from where it ends.
  event(node, "pointerdown", 86, 14);
  event(node, "pointermove", 88, 12);
  event(node, "pointerup", 88, 12);
  assert.strictEqual(selection.test({datum: points[2]}), false);
  // A release of the secondary button isn't a click.
  for (const type of ["pointerdown", "pointerup"])
    node.dispatchEvent(new MouseEvent(type, {clientX: 10, clientY: 90, button: 2}));
  vi.runAllTimers();
  assert.strictEqual(selection.test({datum: points[0]}), false);
});

test("cm.toggle selects the row clicked, rather than clearing, once another source's clause is the one used", () => {
  const {node, drawn} = chart(points, {
    extra: (flow, selection) => flow.add(cm.brush, {as: selection, source: "brush"}),
  });
  click(node, 50, 50);
  // A brush over the last point, the latest clause of the selection.
  event(node, "pointerdown", 80, 20);
  event(node, "pointermove", 100, 0);
  event(node, "pointerup", 100, 0);
  assert.deepStrictEqual(drawn.at(-1), [points[2]]);
  // A click on the point toggled before selects it again.
  click(node, 50, 50);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
});

test("cm.toggle keeps its selection on a click that a legend's item took", () => {
  const renderer = cm.svg({width: 300, height: 200});
  const picked = cm.selection();
  const chosen = cm.selection();
  const root = cm.flow().renderer(renderer);
  root
    .data(points)
    .transform(cm.encode, {x: "x", y: "y", fill: "s"})
    .transform(cm.plane, {x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}, fill: {legend: true}})
    .add(cm.circle, {r: 3})
    .add(cm.toggle, {as: picked})
    .add(cm.legend, {fill: {as: chosen}});
  root.render();
  const node = renderer.node();
  const [cx, cy] = ["cx", "cy"].map((k) => +node.querySelectorAll("circle")[1].getAttribute(k));
  click(node, cx, cy);
  assert.strictEqual(picked.test({datum: points[1]}), true);
  const t = Array.from(node.querySelectorAll("text")).find((t) => t.textContent === "b");
  click(node, +t.getAttribute("x") + 2, +t.getAttribute("y") + 4);
  assert.strictEqual(chosen.test({datum: points[2]}), true);
  assert.strictEqual(picked.test({datum: points[1]}), true);
});

test("cm.toggle with shared true shares x, as cm.tip's does", () => {
  const data = [
    {x: 1, y: 1, s: "a"},
    {x: 1, y: 9, s: "b"},
    {x: 9, y: 5, s: "a"},
  ];
  const {node, drawn} = chart(data, {shared: true});
  click(node, 10, 90);
  assert.deepStrictEqual(drawn.at(-1), [data[0], data[1]]);
});
