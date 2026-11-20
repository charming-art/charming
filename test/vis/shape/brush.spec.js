import assert from "node:assert";
import {afterEach, beforeEach, test, vi} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {recorder} from "../../helpers.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function event(node, type, clientX, clientY) {
  node.dispatchEvent(new MouseEvent(type, {clientX, clientY}));
  vi.runAllTimers();
}

// Drags the pointer over a node from a point to another, through a point between them.
function drag(node, [x0, y0], [x1, y1]) {
  event(node, "pointerdown", x0, y0);
  event(node, "pointermove", (x0 + x1) / 2, (y0 + y1) / 2);
  event(node, "pointermove", x1, y1);
  event(node, "pointerup", x1, y1);
}

function click(node, x, y) {
  event(node, "pointerdown", x, y);
  event(node, "pointerup", x, y);
}

// A 100 × 100 plane without margins, x and y from 0 to 10, with a brush and a shape that records
// the data of the rows it draws, those the selection chooses, each time it's drawn.
const points = [
  {x: 1, y: 1},
  {x: 5, y: 5},
  {x: 9, y: 9},
];

function chart(data = points, {brush = cm.brush, channels = {x: "x", y: "y"}, renderer, ...options} = {}) {
  renderer ??= cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const [shape, drawn] = recorder();
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, channels)
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(shape, {filter: selection})
    .add(brush, {as: selection, ...options});
  root.render();
  const node = renderer.node();
  const extent = () =>
    Array.from(node.querySelectorAll("rect"), (r) => ["x", "y", "width", "height"].map((k) => +r.getAttribute(k)));
  return {node, selection, drawn, extent, root};
}

test("cm.brush selects the rows whose points are in the extent dragged, and draws it", () => {
  const {node, drawn, extent} = chart();
  // From x 4 to 10 and y 0 to 6, in data units.
  drag(node, [40, 100], [100, 40]);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
  assert.deepStrictEqual(extent(), [[40, 40, 60, 60]]);
});

test("cm.brush selects the rows by their key, if they have one", () => {
  const data = points.map((d, i) => ({...d, id: `p${i}`}));
  const {node, selection} = chart(data, {channels: {x: "x", y: "y", key: "id"}});
  drag(node, [40, 100], [100, 40]);
  assert.strictEqual(selection.test({key: "p1", datum: {}}), true);
  assert.strictEqual(selection.test({key: "p0", datum: {}}), false);
});

test("cm.brushX selects the range of x dragged, across the frame, as a range of the data", () => {
  const {node, selection, extent} = chart(points, {brush: cm.brushX});
  drag(node, [30, 50], [70, 50]);
  assert.deepStrictEqual(extent(), [[30, 0, 40, 100]]);
  // Any datum is tested by its x, such as one of another view.
  assert.deepStrictEqual(
    [{x: 2.9}, {x: 3}, {x: 6}, {x: 7.5}].map((datum) => selection.test({datum})),
    [false, true, true, false],
  );
});

test("cm.brushY selects the range of y dragged, across the frame", () => {
  const {node, drawn, extent} = chart(points, {brush: cm.brushY});
  drag(node, [50, 0], [50, 30]);
  assert.deepStrictEqual(extent(), [[0, 0, 100, 30]]);
  assert.deepStrictEqual(drawn.at(-1), [points[2]]);
});

test("cm.brushX with select rows selects the rows under it, and cm.brush with select range its ranges", () => {
  const rows = chart(points, {brush: cm.brushX, select: "rows"});
  drag(rows.node, [30, 50], [70, 50]);
  assert.strictEqual(rows.selection.test({datum: {x: 6}}), false);
  assert.deepStrictEqual(rows.drawn.at(-1), [points[1]]);
  const range = chart(points, {select: "range"});
  drag(range.node, [40, 100], [100, 40]);
  assert.strictEqual(range.selection.test({datum: {x: 6, y: 3}}), true);
  assert.strictEqual(range.selection.test({datum: {x: 6, y: 7}}), false);
});

test("cm.brush keeps its extent in the frame", () => {
  const renderer = cm.svg({width: 120, height: 120});
  const selection = cm.selection();
  const root = cm.flow().renderer(renderer);
  root
    .data(points)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 10, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(cm.brush, {as: selection});
  root.render();
  drag(renderer.node(), [50, 50], [200, -50]);
  const rect = renderer.node().querySelector("rect");
  assert.deepStrictEqual(
    ["x", "y", "width", "height"].map((k) => +rect.getAttribute(k)),
    [50, 10, 60, 40],
  );
});

test("cm.brush moves its extent when dragged inside it, and a click clears it", () => {
  const {node, drawn, extent, selection} = chart();
  drag(node, [0, 100], [30, 70]);
  assert.deepStrictEqual(drawn.at(-1), [points[0]]);
  // Moved by 40 and -40, over the second point.
  drag(node, [10, 90], [50, 50]);
  assert.deepStrictEqual(extent(), [[40, 30, 30, 30]]);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
  click(node, 90, 10);
  assert.deepStrictEqual(extent(), []);
  assert.strictEqual(selection.test({datum: points[1]}, {empty: "none"}), "none");
});

test("cm.brush sets the clause of source, which test may except", () => {
  const {node, selection} = chart(points, {brush: cm.brushX, source: "x"});
  drag(node, [30, 50], [70, 50]);
  assert.strictEqual(selection.test({datum: {x: 9}}), false);
  assert.strictEqual(selection.test({datum: {x: 9}}, {except: "x", empty: true}), true);
});

test("cm.brush listens to the pointer over a canvas", () => {
  const {node, drawn} = chart(points, {renderer: cm.canvas({width: 100, height: 100})});
  drag(node, [40, 100], [100, 40]);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
});

// Two cells side by side, each 100 × 100, with a point at x 5 and y 5.
function facets() {
  const renderer = cm.svg({width: 200, height: 100});
  const selection = cm.selection();
  const [shape, drawn] = recorder({flat: true});
  const cells = [
    ["a", [{x: 5, y: 5, id: 0}]],
    ["b", [{x: 5, y: 5, id: 1}]],
  ];
  const root = cm.flow().renderer(renderer);
  root
    .data(cells)
    .transform(cm.encode, {x: ([name]) => name})
    .transform(cm.spreadX, {padding: 0})
    .transform(cm.plane, {margin: 0, x: {axis: null}})
    .append(cm.g)
    .data(([, rows]) => rows)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(shape, {filter: selection})
    .add(cm.brush, {as: selection});
  root.render();
  return {node: renderer.node(), drawn, cells};
}

test("cm.brush in facets brushes one cell at a time, drawn in that cell only", () => {
  const {node, drawn, cells} = facets();
  drag(node, [140, 40], [160, 60]);
  assert.deepStrictEqual(drawn.slice(-1), [cells[1][1][0]]);
  const rects = () => Array.from(node.querySelectorAll("rect"), (r) => +r.getAttribute("width"));
  assert.deepStrictEqual(rects(), [20]);
  // A brush in the other cell starts anew there; the rows drawn as it's dragged are of that cell.
  drawn.length = 0;
  drag(node, [40, 40], [60, 60]);
  assert.deepStrictEqual(Array.from(new Set(drawn)), [cells[0][1][0]]);
  assert.deepStrictEqual(rects(), [20]);
});

test("cm.brush of a chart built again without it drops what it selected, once the flow is drawn", async () => {
  const {node, selection, root} = chart();
  await Promise.resolve();
  drag(node, [40, 100], [100, 40]);
  assert.strictEqual(selection.test({datum: points[1]}), true);
  await Promise.resolve();
  root.data([0]).append(cm.circle, {x: 10, y: 10, r: 2});
  root.render();
  await Promise.resolve();
  assert.strictEqual(selection.test({datum: points[1]}), false);
  // Touches pan the page again over the renderer, as it has no brush.
  assert.strictEqual(node.style.touchAction, "");
});

test("cm.brushX in a crossfilter filters the data of the other views by its range, but not its own", () => {
  const days = [
    {a: 1, b: 9},
    {a: 5, b: 5},
    {a: 9, b: 1},
  ];
  const selection = cm.selection({resolve: "intersect"});
  const view = (field) => {
    const renderer = cm.svg({width: 100, height: 100});
    const [shape, drawn] = recorder();
    const root = cm.flow().renderer(renderer);
    root
      .data(() => days.filter((d) => selection.test({datum: d}, {except: field, empty: true})))
      .transform(cm.encode, {x: field, y: () => 0})
      .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {axis: null}})
      .add(shape)
      .add(cm.brushX, {as: selection, source: field});
    root.render();
    return {node: renderer.node(), drawn};
  };
  const a = view("a");
  const b = view("b");
  // Brushing a from 4 to 10 keeps the days whose a is in it in b, and every day in a.
  drag(a.node, [40, 50], [100, 50]);
  assert.deepStrictEqual(b.drawn.at(-1), [days[1], days[2]]);
  assert.deepStrictEqual(a.drawn.at(-1), days);
  // Brushing b too, from 0 to 6, keeps in a the days whose b is in it, and in b, those of a.
  drag(b.node, [0, 50], [60, 50]);
  assert.deepStrictEqual(a.drawn.at(-1), [days[1], days[2]]);
  assert.deepStrictEqual(b.drawn.at(-1), [days[1], days[2]]);
});

test("cm.brush follows the pointer at once in a flow with transitions", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const root = cm.flow({transition: {duration: 1000}}).renderer(renderer);
  root
    .data(points)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(cm.circle, {r: 3})
    .add(cm.brushX, {as: selection});
  root.render();
  vi.advanceTimersByTime(2000);
  const node = renderer.node();
  const width = () => +node.querySelector("rect")?.getAttribute("width");
  node.dispatchEvent(new MouseEvent("pointerdown", {clientX: 20, clientY: 50}));
  node.dispatchEvent(new MouseEvent("pointermove", {clientX: 40, clientY: 50}));
  vi.advanceTimersByTime(50);
  assert.strictEqual(width(), 20);
  node.dispatchEvent(new MouseEvent("pointermove", {clientX: 80, clientY: 50}));
  vi.advanceTimersByTime(50);
  assert.strictEqual(width(), 60);
});

test("cm.brush keeps touches from panning the page over its renderer, so that they drag it", () => {
  const {node} = chart();
  assert.strictEqual(node.style.touchAction, "none");
});

test("cm.brush ends a drag when the pointer is released outside the node, if it isn't captured", () => {
  const {node, drawn} = chart();
  event(node, "pointerdown", 40, 100);
  event(node, "pointermove", 100, 40);
  window.dispatchEvent(new MouseEvent("pointerup", {clientX: 120, clientY: 40}));
  vi.runAllTimers();
  // Moving the pointer back over the node, without a button down, doesn't drag the brush.
  event(node, "pointermove", 0, 0);
  assert.deepStrictEqual(drawn.at(-1), [points[1]]);
});

test("cm.brush is cleared by a click that moves the pointer nowhere", () => {
  const {node, selection, extent} = chart();
  drag(node, [40, 100], [100, 40]);
  event(node, "pointerdown", 10, 10);
  event(node, "pointermove", 10, 10);
  event(node, "pointerup", 10, 10);
  assert.deepStrictEqual(extent(), []);
  assert.strictEqual(selection.test({datum: points[1]}, {empty: "none"}), "none");
});

test("cm.brush selects the bars it overlaps, by their boxes, not their middles", () => {
  // Bars from 0 to 10 high, from x 1 to 3 and from x 5 to 7: the extent from x 25 to 45 overlaps
  // the first, whose middle is at 20, and neither in range mode tests the middle only.
  const data = [
    {x: 1, x1: 3, y: 0, y1: 10},
    {x: 5, x1: 7, y: 0, y1: 10},
  ];
  const channels = {x: "x", x1: "x1", y: "y", y1: "y1"};
  const rows = chart(data, {brush: cm.brushX, select: "rows", channels});
  drag(rows.node, [25, 50], [45, 50]);
  assert.deepStrictEqual(rows.drawn.at(-1), [data[0]]);
});

test("cm.brushX over bands selects the categories whose bands it overlaps", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const root = cm.flow().renderer(renderer);
  root
    .data(["a", "b", "c", "d"].map((name) => ({name, v: 1})))
    .transform(cm.encode, {x: "name", y: "v"})
    .transform(cm.spreadX, {padding: 0})
    .transform(cm.plane, {margin: 0, x: {axis: null}, y: {axis: null}})
    .add(cm.rect)
    .add(cm.brushX, {as: selection});
  root.render();
  // The bands are 25 wide; from 30 to 45 overlaps b only, whose middle, 37.5, is in it, and from 45
  // to 55 overlaps b and c, whose middles are out of it.
  const chosen = () => ["a", "b", "c", "d"].map((name) => selection.test({datum: {name}}));
  drag(renderer.node(), [30, 50], [45, 50]);
  assert.deepStrictEqual(chosen(), [false, true, false, false]);
  drag(renderer.node(), [46, 50], [54, 50]);
  assert.deepStrictEqual(chosen(), [false, true, true, false]);
});

// Parallel coordinates of three rows on a, from 0 to 10, and b, from 0 to 100, in a 100 × 100 chart
// without margins: a at x 0 and b at x 100, with a brush of each axis, and a shape that records the
// rows it draws of those the selection chooses, as the rows they were folded from.
const wide = [
  {a: 0, b: 100},
  {a: 5, b: 50},
  {a: 10, b: 0},
];

function parallel({fold = true, fields = ["a", "b"], brush = cm.brushY, by = "x", plane = {}, ...options} = {}) {
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign(
    (renderer, I, value, options, group) => drawn.push(Array.from(new Set(I.map((i) => group[i])))),
    {builtin: true},
  );
  const root = cm.flow().renderer(renderer);
  const flow = fold
    ? root.data(wide).transform(cm.fold, {x: fields})
    : root
        .data(
          wide.flatMap((d) => [
            {k: "a", v: d.a},
            {k: "b", v: d.b},
          ]),
        )
        .transform(cm.encode, {x: "k", y: "v"});
  flow
    .transform(cm.plane, {margin: 0, y: {by: "x", axis: null}, x: {axis: null}, ...plane})
    .add(shape, {filter: selection})
    .add(brush, {as: selection, by, ...options});
  root.render();
  const rects = () => Array.from(renderer.node().querySelectorAll("rect"), (r) => +r.getAttribute("width"));
  return {node: renderer.node(), drawn, selection, rects};
}

test("cm.brushY({by: 'x'}) brushes the axis of a category, choosing the rows whose field is in its extent", () => {
  const {node, drawn} = parallel();
  // Along a, from 4 to 10: the rows of 5 and 10, at y 60 to 0.
  drag(node, [2, 60], [2, 0]);
  assert.deepStrictEqual(drawn.at(-1), [wide[1], wide[2]]);
});

test("cm.brushY({by: 'x'}) keeps the rows within every axis brushed, as one clause", () => {
  const {node, drawn} = parallel();
  drag(node, [2, 60], [2, 0]);
  // Along b, from 40 to 100: the rows of 100 and 50.
  drag(node, [98, 60], [98, 0]);
  assert.deepStrictEqual(drawn.at(-1), [wide[1]]);
  // A click on b clears its brush only.
  click(node, 98, 80);
  assert.deepStrictEqual(drawn.at(-1), [wide[1], wide[2]]);
});

test("cm.brushY({by: 'x'}) without cm.fold chooses the rows under the extent of the axis", () => {
  const {node, drawn} = parallel({fold: false});
  drag(node, [98, 60], [98, 0]);
  // The rows of b of 100 and 50, under the extent on the axis of b, and none of a.
  assert.deepStrictEqual(drawn.at(-1), [
    {k: "b", v: 100},
    {k: "b", v: 50},
  ]);
});

test("cm.brushY({by: 'x'}) sets one clause, of source, which test may except", () => {
  const {node, selection} = parallel({source: "dims"});
  drag(node, [2, 60], [2, 0]);
  drag(node, [98, 60], [98, 0]);
  assert.strictEqual(selection.test({datum: wide[0]}), false);
  assert.strictEqual(selection.test({datum: wide[0]}, {except: "dims", empty: true}), true);
  assert.strictEqual(selection.test({datum: wide[1]}), true);
});

test("cm.brushY({by}) brushes the axes only by the other position, and throws for any other", () => {
  assert.throws(() => parallel({by: "series"}), /invalid by: series/);
  // By the other position, it brushes an axis, in its column.
  const axes = parallel();
  drag(axes.node, [2, 60], [2, 0]);
  assert.deepStrictEqual(axes.rects(), [16]);
});

test("cm.brushY({by: 'x'}) brushes the nearest axis from anywhere in the frame, or within width", () => {
  // At 40, nearer a, at 0, than b, at 100: along a, from 4 to 10, the rows of 5 and 10.
  const {node, drawn} = parallel();
  drag(node, [40, 60], [40, 0]);
  assert.deepStrictEqual(drawn.at(-1), [wide[1], wide[2]]);
  // With a width, only within 8px of an axis.
  const narrow = parallel({width: 16});
  drag(narrow.node, [40, 60], [40, 0]);
  assert.deepStrictEqual(narrow.rects(), []);
});

test("cm.brushY({by: 'x'}) brushes the axis nearest the pointer, where the columns of axes overlap", () => {
  // Five axes over 100px, 25px apart, in columns of 40px: a drag at 18, in both a's and b's, is
  // nearest b, at 25, not a, at 0.
  const fields = ["a", "b", "a2", "b2", "a3"];
  const {node, drawn} = parallel({fields, width: 40});
  drag(node, [18, 60], [18, 0]);
  // Along b, from 40 to 100: the rows of 100 and 50.
  assert.deepStrictEqual(drawn.at(-1), [wide[0], wide[1]]);
});

test("cm.brushX({by: 'y'}) brushes the axis of each category of y", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const drawn = [];
  const shape = Object.assign(
    (renderer, I, value, options, group) => drawn.push(Array.from(new Set(I.map((i) => group[i])))),
    {builtin: true},
  );
  const root = cm.flow().renderer(renderer);
  root
    .data(wide)
    .transform(cm.fold, {y: ["a", "b"]})
    .transform(cm.plane, {margin: 0, x: {by: "y", axis: null}, y: {axis: null}})
    .add(shape, {filter: selection})
    .add(cm.brushX, {as: selection, by: "y"});
  root.render();
  // Along b, at the top, as categories of a point y go up, from 40 to 100: the rows of 100 and 50.
  drag(renderer.node(), [40, 2], [100, 2]);
  assert.deepStrictEqual(drawn.at(-1), [wide[0], wide[1]]);
});

test("cm.brushY({by: 'x'}) in facets brushes the axes of each cell, one cell at a time", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const selection = cm.selection();
  const [shape, drawn] = recorder({flat: true});
  const cells = [
    ["p", wide.slice(0, 2)],
    ["q", wide.slice(1)],
  ];
  const root = cm.flow().renderer(renderer);
  root
    .data(cells)
    .transform(cm.encode, {x: ([name]) => name})
    .transform(cm.spreadX, {padding: 0})
    .transform(cm.plane, {margin: 0, x: {axis: null}})
    .append(cm.g)
    .data(([, rows]) => rows)
    .transform(cm.fold, {x: ["a", "b"]})
    .transform(cm.plane, {y: {by: "x", axis: null}, x: {axis: null}})
    .add(shape, {filter: selection})
    .add(cm.brushY, {as: selection, by: "x"});
  root.render();
  const rects = () =>
    Array.from(
      renderer.node().querySelectorAll("rect"),
      (r) => +r.getAttribute("x") + +(r.parentNode.getAttribute("transform")?.match(/translate\(([\d.]+)/)?.[1] ?? 0),
    );
  // Along a of q, the second cell, from its middle to its top, of the domain shared by the cells,
  // from 0 to 10: its rows of 5 and 10.
  drawn.length = 0;
  drag(renderer.node(), [102, 50], [102, 0]);
  assert.deepStrictEqual(Array.from(new Set(drawn)), [wide[1], wide[2]]);
  assert.strictEqual(rects().length, 1);
  assert.ok(rects()[0] > 50); // around the axis of a of q, at 100
  // Along a of p, the first cell, from the bottom to 3, it starts anew there, with an
  // extent in that cell only: its row of 0, and none of q, from 5.
  drawn.length = 0;
  drag(renderer.node(), [2, 100], [2, 70]);
  assert.deepStrictEqual(Array.from(new Set(drawn)), [wide[0]]);
  assert.strictEqual(rects().length, 1);
  assert.ok(rects()[0] < 50); // around the axis of a of p, at 0
});

test("cm.brushY({by: 'x'}) clears the brush of an axis no longer drawn", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const selection = cm.selection();
  const fields = cm.signal(["a", "b"]);
  const root = cm.flow().renderer(renderer);
  root
    .data(() => wide.flatMap((d) => fields.value.map((k) => ({k, v: d[k]}))))
    .transform(cm.encode, {x: "k", y: "v"})
    .transform(cm.plane, {margin: 0, y: {by: "x", axis: null}, x: {axis: null}})
    .add(cm.brushY, {as: selection, by: "x"});
  root.render();
  vi.runAllTimers();
  drag(renderer.node(), [98, 60], [98, 0]);
  assert.strictEqual(renderer.node().querySelectorAll("rect").length, 1);
  assert.strictEqual(selection._clauses.value.size, 1);
  // Without b, its extent is gone, and its clause with it.
  fields.value = ["a"];
  vi.runAllTimers();
  assert.strictEqual(renderer.node().querySelectorAll("rect").length, 0);
  assert.strictEqual(selection._clauses.value.size, 0);
});

test("cm.brush shows a crosshair where a drag brushes, and move over its extent", () => {
  const {node} = chart();
  event(node, "pointermove", 50, 50);
  assert.strictEqual(node.style.cursor, "crosshair");
  drag(node, [40, 60], [60, 40]);
  event(node, "pointermove", 50, 50);
  assert.strictEqual(node.style.cursor, "move");
  event(node, "pointerleave", 50, 50);
  assert.strictEqual(node.style.cursor, "");
});

test("cm.brushY({by: 'x'}) shows a crosshair where a drag brushes an axis, and move over its extent", () => {
  const {node} = parallel();
  event(node, "pointermove", 40, 50);
  assert.strictEqual(node.style.cursor, "crosshair");
  drag(node, [2, 60], [2, 0]);
  event(node, "pointermove", 2, 30);
  assert.strictEqual(node.style.cursor, "move");
  // Below the extent of a, a drag brushes it anew.
  event(node, "pointermove", 2, 80);
  assert.strictEqual(node.style.cursor, "crosshair");
});

test("cm.brush keeps the crosshair of another brush over the same renderer", () => {
  // The second brush, by x without axes by category, brushes nowhere, and leaves the cursor alone.
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root
    .data(points)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 0, x: {axis: null}, y: {axis: null}})
    .add(cm.brush, {as: cm.selection()})
    .add(cm.brushY, {as: cm.selection(), by: "x"});
  root.render();
  const node = renderer.node();
  event(node, "pointermove", 50, 50);
  assert.strictEqual(node.style.cursor, "crosshair");
});

test("cm.brush fills its extent lightly, so that the marks show through it, and the extents along axes darker", () => {
  const {node} = chart();
  drag(node, [40, 100], [100, 40]);
  assert.strictEqual(node.querySelector("rect").getAttribute("fill-opacity"), "0.08");
  const axes = parallel();
  drag(axes.node, [2, 60], [2, 0]);
  assert.strictEqual(axes.node.querySelector("rect").getAttribute("fill-opacity"), "0.15");
});

test("cm.brush throws for an unknown select, and for as that isn't a selection", () => {
  assert.throws(() => chart(points, {select: "ranges"}), /invalid select: ranges/);
  assert.throws(() => chart(points, {as: "hover"}), /invalid as: hover/);
});
