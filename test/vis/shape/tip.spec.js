import assert from "node:assert";
import {test, vi} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {textWidth} from "../../../src/core/textWidth.js";

// Draws tips for data in a 200 × 100 plane without margins, x and y from 0 to 10, and returns the
// boxes, the lines of text by box, and the swatches it draws.
function tips(data, options = {}, {channels = {x: "x", y: "y"}, plane = {}} = {}) {
  const renderer = cm.svg({width: 200, height: 100});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, channels)
    .transform(cm.plane, {
      margin: 0,
      ...plane,
      x: {domain: [0, 10], axis: null, ...plane.x},
      y: {domain: [0, 10], axis: null, ...plane.y},
    })
    .add(cm.tip, options);
  root.render();
  const node = renderer.node();
  const boxes = Array.from(node.querySelectorAll("path"), (path) => box(path.getAttribute("d")));
  const lines = boxes.map(() => []);
  for (const text of node.querySelectorAll("text")) {
    const x = +text.getAttribute("x");
    const y = +text.getAttribute("y");
    const k = boxes.findIndex(({x0, x1, y0, y1}) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
    const line = lines[k];
    const last = line.at(-1);
    const weight = text.getAttribute("font-weight") === "bold" ? "*" : "";
    const word = `${weight}${text.textContent}${weight}`;
    if (last && last.y === y) last.text += ` ${word}`;
    else line.push({y, text: word});
  }
  const swatches = Array.from(node.querySelectorAll("rect"), (rect) => rect.getAttribute("fill"));
  const rules = node.querySelectorAll("line").length;
  return {boxes, lines: lines.map((line) => line.map(({text}) => text)), swatches, rules};
}

// The bounds of the box of a tip, and the tip of its pointer, if any, from its path.
function box(d) {
  const xs = [];
  const ys = [];
  for (const [, command, value] of d.matchAll(/([MHVL])([^MHVLZ]*)/g)) {
    const [a, b] = value.split(",").map(Number);
    if (command === "M" || command === "L") (xs.push(a), ys.push(b));
    else if (command === "H") xs.push(a);
    else ys.push(a);
  }
  return {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), d};
}

test("cm.tip describes each row by the positions its flow encoded, as in the data, labeled like their scales", () => {
  const {lines} = tips([
    {x: 2, y: 3},
    {x: 8, y: 7},
  ]);
  assert.deepStrictEqual(lines, [
    ["x *2*", "y *3*"],
    ["x *8*", "y *7*"],
  ]);
});

test("cm.tip shows the channels given by label, as fields of the datum or functions of the row, under a title", () => {
  const {lines} = tips([{x: 5, y: 3, name: "a", v: 1234.5}], {
    title: "name",
    channels: {Value: "v", Double: (row) => row.datum.v * 2},
  });
  assert.deepStrictEqual(lines, [["*a*", "Value *1,234.5*", "Double *2,469*"]]);
});

test("cm.tip formats values by format, a function or one by label, and dates in ISO 8601 by default", () => {
  const data = [{x: 5, y: 3, date: new Date(Date.UTC(2020, 1, 3)), time: new Date(Date.UTC(2020, 1, 3, 12))}];
  const channels = {Date: "date", Time: "time", y: "y"};
  assert.deepStrictEqual(tips(data, {channels}).lines, [["Date *2020-02-03*", "Time *2020-02-03T12:00:00Z*", "y *3*"]]);
  assert.deepStrictEqual(tips(data, {channels: {y: "y"}, format: (d) => `${d}!`}).lines, [["y *3!*"]]);
  assert.deepStrictEqual(tips(data, {channels: {y: "y", x: "x"}, format: {y: (d) => d.toFixed(1)}}).lines, [
    ["y *3.0*", "x *5*"],
  ]);
});

test("cm.tip sizes its box by its texts, with padding, above its row, pointing at it", () => {
  const {boxes} = tips([{x: 5, y: 3}], {channels: {Label: "x"}});
  const width = 2 * 8 + textWidth("Label ", 10) + textWidth("5", 10) * 1.1;
  const height = 12 + 2 * 8 - 2;
  const [{x0, x1, y0, y1, d}] = boxes;
  assert.ok(Math.abs(x1 - x0 - width) < 1e-6);
  // The pointer is at the row, at 100, 70, under the box.
  assert.ok(d.includes("L100,70"));
  assert.ok(Math.abs(y1 - 70 - 0) < 1e-6 && Math.abs(70 - 6 - height - y0) < 1e-6);
});

test("cm.tip flips below its row without room above, and moves inward at the edges", () => {
  // The row is at 100, 5: the pointer is above the box, which starts under it.
  const [top] = tips([{x: 5, y: 9.5}], {channels: {x: "x"}}).boxes;
  const [px, py] = top.d
    .match(/L([\d.]+),([\d.]+)/)
    .slice(1)
    .map(Number);
  assert.ok(Math.abs(px - 100) < 1e-6 && Math.abs(py - 5) < 1e-6);
  assert.ok(Math.abs(top.y0 - 5) < 1e-6 && top.y1 > 11);
  const [right] = tips([{x: 10, y: 3}], {channels: {x: "x"}}).boxes;
  assert.ok(Math.abs(right.x1 - 200) < 1e-6);
  const [left] = tips([{x: 0, y: 3}], {channels: {x: "x"}}).boxes;
  assert.strictEqual(left.x0, 0);
});

// Two series at two dates, b drawn before a in the data.
const day = (d) => new Date(Date.UTC(2020, 0, d));
const series = [
  {date: day(1), v: 1, s: "b"},
  {date: day(1), v: 5, s: "a"},
  {date: day(2), v: 2, s: "b"},
  {date: day(2), v: 6, s: "a"},
];

test("cm.tip with shared describes the rows at each x in one box, titled by the x, a line per series in the order of its scale", () => {
  const {lines, swatches} = tips(
    series,
    {shared: true},
    {
      channels: {x: "date", y: "v", fill: "s"},
      plane: {x: {domain: undefined}, fill: {domain: ["a", "b"], range: ["red", "blue"]}},
    },
  );
  assert.deepStrictEqual(lines, [
    ["*2020-01-01*", "a *5*", "b *1*"],
    ["*2020-01-02*", "a *6*", "b *2*"],
  ]);
  assert.deepStrictEqual(swatches, ["red", "blue", "red", "blue"]);
});

test("cm.tip with shared shows value instead of y, formatted by its label, and the title given", () => {
  const data = series.map((d) => ({...d, w: d.v * 10}));
  const {lines} = tips(
    data.slice(0, 2),
    {shared: true, value: "w", title: () => "Day one", format: {w: (d) => `${d}%`}},
    {channels: {x: "date", y: "v", stroke: "s"}, plane: {x: {domain: undefined}}},
  );
  assert.deepStrictEqual(lines, [["*Day one*", "a *50%*", "b *10%*"]]);
});

test("cm.tip with shared is beside the x, at the top of the frame or in its middle, with a rule across it if asked", () => {
  const options = {channels: {x: "x", y: "y", stroke: "s"}};
  const data = [
    {x: 2, y: 3, s: "a"},
    {x: 2, y: 5, s: "b"},
  ];
  const top = tips(data, {shared: true}, options);
  assert.deepStrictEqual([top.boxes[0].x0, top.boxes[0].y0, top.rules], [46, 0, 0]);
  const middle = tips(data, {shared: true, anchor: "middle", rule: true}, options);
  const {y0, y1} = middle.boxes[0];
  assert.ok(Math.abs((y0 + y1) / 2 - 50) < 1e-6);
  assert.strictEqual(middle.rules, 1);
  // Without room on the right, it's on the left of the x.
  const [left] = tips(
    data.map((d) => ({...d, x: 9.5})),
    {shared: true},
    options,
  ).boxes;
  assert.strictEqual(left.x1, 184);
});

test("cm.tip is drawn over the axes of its chart and of the charts it's nested in, such as the labels of facets", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const root = cm.flow().renderer(renderer);
  root
    .data([["a", [{x: 2, y: 3}]]])
    .transform(cm.encode, {x: ([name]) => name})
    .transform(cm.spreadX)
    .transform(cm.plane, {x: {axis: "top"}})
    .append(cm.g)
    .data(([, rows]) => rows)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane)
    .add(cm.tip);
  root.render();
  const elements = Array.from(renderer.node().querySelectorAll("*"));
  const tip = renderer.node().querySelector("path");
  const last = (tag) =>
    elements.findLastIndex((element) => element.tagName === tag && !tip.parentNode.contains(element));
  assert.ok(elements.indexOf(tip) > Math.max(last("text"), last("line")));
});

test("cm.tip with shared y describes the rows at each y in one box, titled by the y, with the values of x", () => {
  const {lines} = tips(
    series,
    {shared: "y"},
    {channels: {x: "v", y: "date", stroke: "s"}, plane: {y: {domain: undefined}}},
  );
  assert.deepStrictEqual(lines, [
    ["*2020-01-01*", "a *5*", "b *1*"],
    ["*2020-01-02*", "a *6*", "b *2*"],
  ]);
});

test("cm.tip with shared y is under the y, else above it, at the left of the frame, in its middle or at its right", () => {
  const options = {channels: {x: "x", y: "y", stroke: "s"}};
  const at = (y) => [
    {x: 2, y, s: "a"},
    {x: 4, y, s: "b"},
  ];
  // The rows are at y 30, and the box, a title and two lines, is 50 high.
  const left = tips(at(7), {shared: "y", rule: true}, options);
  assert.deepStrictEqual([left.boxes[0].x0, left.boxes[0].y0, left.rules], [0, 36, 1]);
  const [right] = tips(at(7), {shared: "y", anchor: "right"}, options).boxes;
  assert.strictEqual(right.x1, 200);
  const [middle] = tips(at(7), {shared: "y", anchor: "middle"}, options).boxes;
  assert.ok(Math.abs((middle.x0 + middle.x1) / 2 - 100) < 1e-6);
  // At y 90, without room under it, it's above it.
  const [above] = tips(at(1), {shared: "y"}, options).boxes;
  assert.ok(Math.abs(above.y1 - 84) < 1e-6);
});

test("cm.tip with shared x is at the bottom of the frame with anchor bottom", () => {
  const data = [
    {x: 2, y: 3, s: "a"},
    {x: 2, y: 5, s: "b"},
  ];
  const [bottom] = tips(data, {shared: true, anchor: "bottom"}, {channels: {x: "x", y: "y", stroke: "s"}}).boxes;
  assert.strictEqual(bottom.y1, 100);
});

test("cm.tip keeps a box in the bounds when it fits neither above nor below its row, on the side with more room", () => {
  // Seven lines, 86 high, in a chart 100 high.
  const channels = {a: "x", b: "x", c: "x", d: "x", e: "x", f: "x", g: "x"};
  for (const y of [4, 7]) {
    const [box] = tips([{x: 5, y}], {channels}).boxes;
    assert.ok(box.y0 >= 0 && box.y1 <= 100, `${box.y0} to ${box.y1} at y ${y}`);
  }
  // At y 40, there's more room below, at 60, and the box is under the row, moved up to fit.
  const [below] = tips([{x: 5, y: 7}], {channels}).boxes;
  assert.ok(Math.abs(below.y1 - 100) < 1e-6);
});

test("cm.tip formats a title given, such as a date, by format or by default", () => {
  const data = [{x: 5, y: 3, date: new Date(Date.UTC(2020, 0, 1))}];
  assert.deepStrictEqual(tips(data, {title: "date", channels: {}}).lines, [["*2020-01-01*"]]);
  assert.deepStrictEqual(tips(data, {title: "date", channels: {}, format: {date: (d) => d.getUTCFullYear()}}).lines, [
    ["*2020*"],
  ]);
});

test("cm.tip with shared x marks the middle of the rows at the x, such as grouped bars", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const root = cm.flow().renderer(renderer);
  root
    .data([
      {s: "A", v: 5, f: "a"},
      {s: "A", v: 1, f: "b"},
      {s: "B", v: 2, f: "a"},
      {s: "B", v: 3, f: "b"},
    ])
    .transform(cm.encode, {x: "s", y: "v", fill: "f"})
    .transform(cm.spreadX, {padding: 0})
    .transform(cm.stackX)
    .transform(cm.plane, {margin: 0, x: {axis: null}, y: {axis: null}})
    .add(cm.tip, {shared: true, rule: true});
  root.render();
  // The bands of A and B are from 0 to 100 and 100 to 200.
  const rules = Array.from(renderer.node().querySelectorAll("line"), (line) => +line.getAttribute("x1"));
  assert.deepStrictEqual(rules, [50, 150]);
});

test("cm.tip follows its rows at once in a flow with transitions", () => {
  vi.useFakeTimers();
  const renderer = cm.svg({width: 200, height: 100});
  const hover = cm.selection();
  const root = cm.flow({transition: {duration: 1000}}).renderer(renderer);
  const data = [
    {x: 2, y: 3},
    {x: 8, y: 3},
  ];
  root
    .data(data)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 0, x: {domain: [0, 10], axis: null}, y: {domain: [0, 10], axis: null}})
    .add(cm.tip, {filter: hover, channels: {x: "x"}});
  root.render();
  const pointerX = () =>
    +renderer
      .node()
      .querySelector("path")
      .getAttribute("d")
      .match(/L([\d.]+),/)[1];
  hover.set("hover", {datums: [data[0]]});
  vi.advanceTimersByTime(2000);
  hover.set("hover", {datums: [data[1]]});
  vi.advanceTimersByTime(50);
  const x = pointerX();
  vi.useRealTimers();
  assert.strictEqual(x, 160);
});
