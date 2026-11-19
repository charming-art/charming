import assert from "node:assert";
import {afterEach, beforeEach, test, vi} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// Moves the pointer over a node, or out of it, and draws the flows whose selections changed.
function move(node, clientX, clientY) {
  node.dispatchEvent(new MouseEvent("pointermove", {clientX, clientY}));
  vi.runAllTimers();
}

function leave(node) {
  node.dispatchEvent(new MouseEvent("pointerleave"));
  vi.runAllTimers();
}

// A 100 × 100 plane without margins, x and y from 0 to 10, with an interactor and a shape that
// records the data of the rows it draws, those the selection chooses, each time it's drawn.
function chart(data, {interactor = cm.nearestX, channels = {x: "x", y: "y"}, renderer, ...options} = {}) {
  renderer ??= cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(I.map((i) => group[i])), {
    builtin: true,
  });
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, channels)
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(shape, {filter: selection})
    .add(interactor, {as: selection, ...options});
  root.render();
  return {node: renderer.node(), selection, drawn, root};
}

const points = [
  {x: 1, y: 1},
  {x: 5, y: 9},
  {x: 6, y: 2},
];

test("cm.nearestX selects the row nearest the pointer along x", () => {
  const {node, drawn} = chart(points);
  move(node, 52, 90);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
  move(node, 58, 10);
  assert.deepStrictEqual(drawn.at(-1), [points[2]]);
});

test("cm.nearest selects the row nearest the pointer, and cm.nearestY the row nearest it along y", () => {
  const near = chart(points, {interactor: cm.nearest});
  move(near.node, 58, 70);
  assert.deepStrictEqual(near.drawn.at(-1), [points[2]]);
  const nearY = chart(points, {interactor: cm.nearestY});
  move(nearY.node, 50, 12);
  assert.deepStrictEqual(nearY.drawn.at(-1), [points[1]]);
});

test("cm.nearestX selects nothing farther than maxDistance pixels from the pointer", () => {
  const {node, drawn} = chart(points, {maxDistance: 5});
  move(node, 30, 50);
  assert.deepStrictEqual(drawn.at(-1), []);
  move(node, 13, 50);
  assert.deepStrictEqual(drawn.at(-1), [points[0]]);
});

test("cm.nearestX clears its selection when the pointer leaves", () => {
  const {node, drawn} = chart(points);
  move(node, 52, 50);
  leave(node);
  assert.deepStrictEqual(drawn.at(-1), []);
});

test("cm.nearestX sets its selection only when the row nearest the pointer changes", () => {
  const {node, drawn} = chart(points);
  move(node, 50, 50);
  move(node, 51, 40);
  move(node, 49, 60);
  assert.strictEqual(drawn.length, 2);
});

test("cm.nearestX selects a row by its key, if it has one", () => {
  const data = [
    {id: "a", x: 1, y: 1},
    {id: "b", x: 5, y: 5},
  ];
  const {node, selection} = chart(data, {channels: {x: "x", y: "y", key: "id"}});
  move(node, 50, 50);
  assert.strictEqual(selection.test({key: "b", datum: {}}), true);
});

test("cm.nearestX with by selects every row with the value of that channel of the row nearest the pointer", () => {
  const day = (d) => new Date(Date.UTC(2020, 0, d));
  const data = [
    {date: day(1), y: 1, s: "a"},
    {date: day(2), y: 2, s: "a"},
    {date: day(1), y: 5, s: "b"},
    {date: day(2), y: 6, s: "b"},
  ];
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(I.map((i) => group[i])), {
    builtin: true,
  });
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "date", y: "y", stroke: "s"})
    .transform(cm.plane, {margin: 0, x: {axis: null}, y: {axis: null}})
    .add(shape, {filter: selection})
    .add(cm.nearestX, {as: selection, by: "x"});
  root.render();
  move(renderer.node(), 90, 50);
  assert.deepStrictEqual(drawn.at(-1), [data[1], data[3]]);
});

test("cm.nearestX reads the pointer in the coordinates of the renderer, whose node may be drawn at another size", () => {
  const {node, drawn} = chart(points);
  node.getBoundingClientRect = () => ({left: 10, top: 20, width: 50, height: 50, right: 60, bottom: 70});
  // The middle of the node is the middle of the chart, nearest the second point.
  move(node, 36, 45);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
});

test("cm.nearestX listens to the pointer over a canvas", () => {
  const {node, drawn} = chart(points, {renderer: cm.canvas({width: 100, height: 100})});
  move(node, 58, 10);
  assert.deepStrictEqual(drawn.at(-1), [points[2]]);
});

test("cm.nearestX in facets searches the rows of the cell under the pointer", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(...I.map((i) => group[i])), {
    builtin: true,
  });
  const cells = [
    ["a", [{x: 1, y: 5}]],
    ["b", [{x: 9, y: 5}]],
  ];
  const root = cm.flow().renderer(renderer);
  root
    .data(cells)
    .transform(cm.encode, {x: ([name]) => name})
    .transform(cm.spreadX, {padding: 0})
    .transform(cm.plane, {margin: 0, x: {axis: null}, y: {axis: null}})
    .append(cm.g)
    .data(([, rows]) => rows)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(shape, {filter: selection})
    .add(cm.nearest, {as: selection, maxDistance: 100});
  root.render();
  // The pointer is in the second cell, nearer the point of the first cell than that of its own.
  move(renderer.node(), 105, 50);
  assert.deepStrictEqual(drawn, [cells[1][1][0]]);
});

test("cm.nearestX of a chart built again drops what the old one selected", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const {node, selection, root} = chart(points, {renderer});
  move(node, 50, 50);
  // Building the flow after it's drawn starts anew, without the interactor.
  root.data([0]).append(cm.circle, {x: 10, y: 10, r: 2});
  root.render();
  move(node, 50, 50);
  assert.strictEqual(selection.test({datum: points[1]}), false);
});

test("cm.nearestX with by selects the row nearest the pointer itself, if that channel was encoded again as a constant", () => {
  const data = [
    {x: 1, y: 1, s: "a"},
    {x: 9, y: 1, s: "a"},
  ];
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(I.map((i) => group[i])), {
    builtin: true,
  });
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "x", y: "y", fill: "s"})
    .transform(cm.encode, {fill: "red"})
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(shape, {filter: selection})
    .add(cm.nearestX, {as: selection, by: "fill"});
  root.render();
  move(renderer.node(), 90, 90);
  assert.deepStrictEqual(drawn.at(-1), [data[1]]);
});

test("cm.tip of a selection is removed once the pointer leaves, in facets too", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const selection = cm.selection();
  const root = cm.flow().renderer(renderer);
  root
    .data([
      ["a", [{x: 1, y: 5}]],
      ["b", [{x: 9, y: 5}]],
    ])
    .transform(cm.encode, {x: ([name]) => name})
    .transform(cm.spreadX, {padding: 0})
    .transform(cm.plane, {margin: 0, x: {axis: null}})
    .append(cm.g)
    .data(([, rows]) => rows)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(cm.nearest, {as: selection, maxDistance: 100})
    .add(cm.tip, {filter: selection});
  root.render();
  const node = renderer.node();
  move(node, 10, 50);
  move(node, 190, 50);
  assert.strictEqual(node.querySelectorAll("path").length, 1);
  leave(node);
  assert.strictEqual(node.querySelectorAll("path").length, 0);
});

test("cm.nearest picks the bar under the pointer, rather than a shorter one whose middle is nearer", () => {
  // A tall bar from x 0 to 10 and y 0 to 90, and a short one from x 10 to 20 and y 0 to 10, in
  // pixels, y down.
  const data = [
    {x: 0, x1: 1, y: 0, y1: 9},
    {x: 1, x1: 2, y: 0, y1: 1},
  ];
  const {node, drawn} = chart(data, {interactor: cm.nearest, channels: {x: "x", x1: "x1", y: "y", y1: "y1"}});
  move(node, 8, 95);
  assert.deepStrictEqual(drawn.at(-1), [data[0]]);
  // Over the short bar, it's the one picked.
  move(node, 12, 95);
  assert.deepStrictEqual(drawn.at(-1), [data[1]]);
});

test("cm.nearestX picks, of the segments of a stack, the one under the pointer, even if another's middle is nearer", () => {
  // A long segment from y 0 to 8, whose middle is at 60 pixels, and a short one from 8 to 9, at 15.
  const data = [
    {x: 5, y: 0, y1: 8},
    {x: 5, y: 8, y1: 9},
  ];
  const {node, drawn} = chart(data, {channels: {x: "x", y: "y", y1: "y1"}});
  move(node, 50, 25);
  assert.deepStrictEqual(drawn.at(-1), [data[0]]);
  move(node, 50, 15);
  assert.deepStrictEqual(drawn.at(-1), [data[1]]);
});

test("cm.nearestX of a chart built again drops what the old one selected once it's drawn, before the pointer moves", async () => {
  const renderer = cm.svg({width: 100, height: 100});
  const {node, selection, root} = chart(points, {renderer});
  move(node, 50, 50);
  // The chart is built again with an interactor of its own, and the pointer doesn't move.
  root
    .data(points)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(cm.nearestX, {as: cm.selection()});
  root.render();
  await Promise.resolve();
  assert.strictEqual(selection.test({datum: points[1]}), false);
});

test("cm.nearestX sets the clause of source, which test may except", () => {
  const {node, selection} = chart(points, {source: "hover"});
  move(node, 52, 50);
  assert.strictEqual(selection.test({datum: points[1]}), true);
  assert.strictEqual(selection.test({datum: points[1]}, {except: "hover"}), false);
});

test("cm.nearestX with by tells apart values that are objects, as the selection does", () => {
  const a = {name: "a"};
  const b = {name: "b"};
  const data = [
    {x: 1, y: 1, c: a},
    {x: 9, y: 1, c: b},
  ];
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "x", y: "y", fill: "c"})
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(cm.nearestX, {as: selection, by: "fill"});
  root.render();
  move(renderer.node(), 10, 90);
  move(renderer.node(), 90, 90);
  assert.deepStrictEqual(
    data.map((datum) => selection.test({datum})),
    [false, true],
  );
});

test("cm.nearestX of a chart built again under the pointer selects what's under it, once it's drawn", async () => {
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const root = cm.flow().renderer(renderer);
  const build = () => {
    root
      .data(points)
      .transform(cm.encode, {x: "x", y: "y"})
      .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
      .add(cm.nearestX, {as: selection});
    root.render();
  };
  build();
  move(renderer.node(), 52, 50);
  build();
  await Promise.resolve();
  assert.strictEqual(selection.test({datum: points[1]}), true);
  // Once the pointer leaves, a chart built again selects nothing.
  leave(renderer.node());
  build();
  await Promise.resolve();
  assert.strictEqual(selection.test({datum: points[1]}), false);
});

// A pie of three slices in a 200 × 200 polar frame without margins, centered at 100, 100 with a
// radius of 100: a from 12 to 3 o'clock, b from 3 to 6, and c the left half; and a shape that
// records the names of the rows it draws, those the selection chooses.
const slices = [
  {name: "a", v: 1},
  {name: "b", v: 1},
  {name: "c", v: 2},
];

function pie({interactor = cm.nearest, polar = {}, ...options} = {}) {
  const renderer = cm.svg({width: 200, height: 200});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(I.map((i) => group[i].name)), {
    builtin: true,
  });
  const root = cm.flow().renderer(renderer);
  root
    .data(slices)
    .transform(cm.encode, {x: "v", fill: "name"})
    .transform(cm.stackX)
    .transform(cm.polar, {margin: 0, ...polar})
    .add(shape, {filter: selection})
    .add(interactor, {as: selection, ...options});
  root.render();
  return {node: renderer.node(), drawn};
}

test("cm.nearest in cm.polar picks the slice under the pointer, by its angles", () => {
  const {node, drawn} = pie();
  move(node, 150, 50);
  assert.deepStrictEqual(drawn.at(-1), ["a"]);
  move(node, 150, 150);
  assert.deepStrictEqual(drawn.at(-1), ["b"]);
  move(node, 50, 100);
  assert.deepStrictEqual(drawn.at(-1), ["c"]);
  // Across 12 o'clock, just left of it is the end of c, and just right of it the start of a.
  move(node, 95, 10);
  assert.deepStrictEqual(drawn.at(-1), ["c"]);
  move(node, 105, 10);
  assert.deepStrictEqual(drawn.at(-1), ["a"]);
});

test("cm.nearest in cm.polar picks a slice near the pointer in the hole of a donut or past its outer radius, within maxDistance", () => {
  // The hole is 50 wide. At 45°, in a, 5 and 30 from the ring are within maxDistance, 40; the
  // center, 50 from it, isn't.
  const donut = pie({polar: {innerRadius: 0.5}});
  const at = (r) => [100 + r * Math.SQRT1_2, 100 - r * Math.SQRT1_2];
  move(donut.node, ...at(45));
  assert.deepStrictEqual(donut.drawn.at(-1), ["a"]);
  move(donut.node, ...at(20));
  assert.deepStrictEqual(donut.drawn.at(-1), ["a"]);
  move(donut.node, 100, 100);
  assert.deepStrictEqual(donut.drawn.at(-1), []);
  const near = pie();
  // 30 past the outer radius, within maxDistance, then 60 past it.
  move(near.node, 230, 101);
  assert.deepStrictEqual(near.drawn.at(-1), ["b"]);
  move(near.node, 260, 101);
  assert.deepStrictEqual(near.drawn.at(-1), []);
});

test("cm.nearest in cm.polar picks the stacked wedge under the pointer, rather than one whose middle is nearer", () => {
  // At one angle, a wedge from radius 0 to 89, whose middle is at 44, and one from 89 to 100, at 94.
  const data = [
    {k: "A", v: 8, s: "in"},
    {k: "A", v: 1, s: "out"},
  ];
  const renderer = cm.svg({width: 200, height: 200});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(I.map((i) => group[i].s)), {
    builtin: true,
  });
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "k", y: "v", fill: "s"})
    .transform(cm.spreadX)
    .transform(cm.stackY)
    .transform(cm.polar, {margin: 0, y: {type: "linear"}})
    .add(shape, {filter: selection})
    .add(cm.nearest, {as: selection});
  root.render();
  // At 3 o'clock, at a radius of 80, nearer the middle of out but in in.
  move(renderer.node(), 180, 100);
  assert.deepStrictEqual(drawn.at(-1), ["in"]);
  move(renderer.node(), 195, 100);
  assert.deepStrictEqual(drawn.at(-1), ["out"]);
});

test("cm.nearestX in cm.polar with by selects every row at the angle nearest the pointer", () => {
  // Two radial lines at the angles of t from 0 to 4, a full turn: t 1 is at 3 o'clock.
  const data = [0, 1, 2, 3].flatMap((t) => [
    {t, v: 5, s: "a"},
    {t, v: 8, s: "b"},
  ]);
  const renderer = cm.svg({width: 200, height: 200});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(I.map((i) => group[i])), {
    builtin: true,
  });
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "t", y: "v", stroke: "s"})
    .transform(cm.polar, {margin: 0, x: {domain: [0, 4]}, y: {domain: [0, 10], type: "linear"}})
    .add(shape, {filter: selection})
    .add(cm.nearestX, {as: selection, by: "x"});
  root.render();
  move(renderer.node(), 170, 105);
  assert.deepStrictEqual(drawn.at(-1), [data[2], data[3]]);
});

test("cm.nearest in a chart in cm.polar nested at points picks the slice of the chart under the pointer", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(...I.map((i) => group[i])), {
    builtin: true,
  });
  // Two pies of 40 × 40 at x 50 and 150, each of two halves, the right half first.
  const pies = [
    {x: 2.5, y: 5, rows: [{n: "a right"}, {n: "a left"}]},
    {x: 7.5, y: 5, rows: [{n: "b right"}, {n: "b left"}]},
  ];
  const root = cm.flow().renderer(renderer);
  root
    .data(pies)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .append(cm.g)
    .data((d) => d.rows)
    .transform(cm.encode, {x: () => 1, fill: "n"})
    .transform(cm.stackX)
    .transform(cm.polar, {width: 40, height: 40})
    .add(shape, {filter: selection})
    .add(cm.nearest, {as: selection, maxDistance: 2});
  root.render();
  // Left of the center of the second pie, at 150, 50.
  move(renderer.node(), 140, 52);
  assert.deepStrictEqual(drawn, [pies[1].rows[1]]);
});

test("cm.nearest in charts in cm.polar nested at points picks a slice near the pointer outside a pie, within maxDistance", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(...I.map((i) => group[i].n)), {
    builtin: true,
  });
  // Two pies of radius 20 at 50, 50 and 150, 50, each of two halves, the right half first.
  const pies = [
    {x: 2.5, y: 5, rows: [{n: "a right"}, {n: "a left"}]},
    {x: 7.5, y: 5, rows: [{n: "b right"}, {n: "b left"}]},
  ];
  const root = cm.flow().renderer(renderer);
  root
    .data(pies)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .append(cm.g)
    .data((d) => d.rows)
    .transform(cm.encode, {x: () => 1, fill: "n"})
    .transform(cm.stackX)
    .transform(cm.polar, {width: 40, height: 40})
    .add(shape, {filter: selection})
    .add(cm.nearest, {as: selection, maxDistance: 40});
  root.render();
  // 10 past the right of the second pie, outside the square around it.
  move(renderer.node(), 180, 50);
  assert.deepStrictEqual(drawn.slice(-1), ["b right"]);
});

test("cm.nearestX appended to a mark picks the rows of the chart the mark returns, in each row's cell", () => {
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign((renderer, I, value, options, group) => drawn.push(I.map((i) => group[i])), {
    builtin: true,
  });
  const scatter = cm.mark((flow, value, {group}) =>
    flow
      .data((i) => group[i].points)
      .transform(cm.encode, {x: "x", y: "y"})
      .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}}),
  );
  const renderer = cm.svg({width: 200, height: 100});
  const root = cm.flow().renderer(renderer);
  root
    .data([{points: points.slice(0, 1)}, {points: points.slice(1)}])
    .transform(cm.encode, {x: (d, i) => i})
    .transform(cm.spreadX, {padding: 0})
    .transform(cm.plane, {margin: 0, x: {axis: null}})
    .append(scatter)
    .add(shape, {filter: selection})
    .add(cm.nearestX, {as: selection});
  root.render();
  // The second cell spans 100 to 200: its x 5 is at 150, and 6 at 160.
  move(renderer.node(), 158, 50);
  assert.deepStrictEqual(drawn.slice(-2), [[], [points[2]]]);
  move(renderer.node(), 20, 50);
  assert.deepStrictEqual(drawn.slice(-2), [[points[0]], []]);
});
