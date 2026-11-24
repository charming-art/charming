import assert from "node:assert";
import {test, vi} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {probe} from "../../helpers.js";

test("terminal({cols, rows}) returns a renderer measured in cells", () => {
  const renderer = cm.terminal({cols: 10, rows: 5});
  assert.strictEqual(renderer._props.width, 10);
  assert.strictEqual(renderer._props.height, 5);
  assert.strictEqual(renderer._props.cols, 10);
  assert.strictEqual(renderer._props.rows, 5);
  assert.strictEqual(renderer._props.mode, "single");
});

test("terminal({mode}) sets the render mode", () => {
  assert.strictEqual(cm.terminal({cols: 2, rows: 2, mode: "double"})._props.mode, "double");
});

test("terminal().node() returns a canvas", () => {
  assert.ok(cm.terminal({cols: 2, rows: 2}).node() instanceof HTMLCanvasElement);
});

test("terminal() can be called several times, sharing one backend", () => {
  const a = cm.terminal({cols: 3, rows: 1});
  const b = cm.terminal({cols: 5, rows: 2});
  assert.notStrictEqual(a, b);
  assert.strictEqual(a._memory, b._memory);
  assert.strictEqual(b._props.width, 5);
});

test("terminal() works with fit, which maps to cells", () => {
  const [shape, calls] = probe();
  const root = cm.flow().renderer(cm.terminal({cols: 21, rows: 11}));
  root
    .data([0, 1])
    .transform(cm.bind, {x: (d) => d, y: (d) => d})
    .transform(cm.fit)
    .append(shape);
  root.render();
  assert.deepStrictEqual(calls[0].x, [0, 21]);
  assert.deepStrictEqual(calls[0].y, [0, 11]);
});

test("terminal({fontWeight}) measures cells in that font weight", () => {
  // jsdom doesn't lay out text, so make bold glyphs measure wider.
  const {getBoundingClientRect} = HTMLElement.prototype;
  HTMLElement.prototype.getBoundingClientRect = function () {
    return {width: this.style.fontWeight === "bold" ? 10 : 8, height: 16};
  };
  try {
    assert.strictEqual(cm.terminal({cols: 2, rows: 2})._props.glyphWidth, 8);
    assert.strictEqual(cm.terminal({cols: 2, rows: 2, fontWeight: "bold"})._props.glyphWidth, 10);
  } finally {
    HTMLElement.prototype.getBoundingClientRect = getBoundingClientRect;
  }
});

test('terminal({mode: "double"}).toString() draws an empty cell two characters wide', () => {
  const renderer = cm.terminal({cols: 2, rows: 1, mode: "double"});
  assert.strictEqual(renderer.toString(), "····");
});

test('terminal({units: "pixels"}) measures the shapes in pixels and the grid in cells of 6 by 12', () => {
  const renderer = cm.terminal({width: 640, height: 400, units: "pixels"});
  assert.strictEqual(renderer._props.cols, 106);
  assert.strictEqual(renderer._props.rows, 33);
  // The size is that of the grid, whole cells, so that charts are laid out on it.
  assert.strictEqual(renderer._props.width, 636);
  assert.strictEqual(renderer._props.height, 396);
});

test('terminal({units: "pixels", cellWidth, cellHeight}) sets the size of a cell in pixels', () => {
  const renderer = cm.terminal({width: 100, height: 100, units: "pixels", cellWidth: 10, cellHeight: 20});
  assert.strictEqual(renderer._props.cols, 10);
  assert.strictEqual(renderer._props.rows, 5);
});

test('terminal({units: "pixels"}) draws a shape in the cells it covers', () => {
  const renderer = cm.terminal({width: 60, height: 24, units: "pixels"});
  const root = cm.flow().renderer(renderer);
  root.append(cm.rect, {x: 12, y: 12, width: 24, height: 12, fill: "cell(#)"});
  root.render();
  assert.strictEqual(renderer.toString(), "··········\n··####····");
});

test("terminal({units}) throws an error for unknown units", () => {
  assert.throws(() => cm.terminal({units: "inches"}), /Unknown terminal units: inches/);
});

test("terminal.resize(width, height) resizes the grid in place", () => {
  const renderer = cm.terminal({width: 60, height: 24, units: "pixels"});
  const node = renderer.node();
  renderer.resize(120, 36);
  assert.strictEqual(renderer.node(), node);
  assert.strictEqual(renderer._props.cols, 20);
  assert.strictEqual(renderer._props.rows, 3);
  assert.strictEqual(renderer.toString(), ["·".repeat(20), "·".repeat(20), "·".repeat(20)].join("\n"));
});

test("terminal.erase() clears what's drawn", () => {
  const renderer = cm.terminal({cols: 3, rows: 1});
  const root = cm.flow().renderer(renderer);
  root.append(cm.point, {x: 1, y: 0, stroke: "cell(@)"});
  root.render();
  assert.strictEqual(renderer.toString(), "·@·");
  renderer.erase();
  assert.strictEqual(renderer.toString(), "···");
});

test("terminal draws with transitions, from frame to frame", () => {
  vi.useFakeTimers();
  try {
    const renderer = cm.terminal({cols: 10, rows: 1});
    const root = cm.flow({transition: {duration: 100, ease: "linear"}}).renderer(renderer);
    const draw = (x) => root.append(cm.point, {x, y: 0, stroke: "cell(@)", key: "a"});
    draw(0);
    root.render();
    draw(8);
    root.render();
    vi.advanceTimersByTime(50);
    assert.strictEqual(renderer.toString(), "····@·····");
    vi.advanceTimersByTime(100);
    assert.strictEqual(renderer.toString(), "········@·");
  } finally {
    vi.useRealTimers();
  }
});

test('terminal({units: "pixels", cols, rows}) is as wide and tall as its cells', () => {
  const renderer = cm.terminal({units: "pixels", cols: 80, rows: 30});
  assert.strictEqual(renderer._props.width, 480);
  assert.strictEqual(renderer._props.height, 360);
  assert.strictEqual(renderer._props.cols, 80);
});

test("terminal.resize(cols, rows) resizes the grid in cells, in cell units", () => {
  const renderer = cm.terminal({cols: 80, rows: 24});
  renderer.resize(60, 24);
  assert.strictEqual(renderer._props.cols, 60);
  assert.strictEqual(renderer._props.rows, 24);
  assert.strictEqual(renderer._props.width, 60);
});

test("terminal() has the resolution of a cell, in the units of its shapes, for charts to snap to", () => {
  assert.deepStrictEqual(cm.terminal({width: 60, height: 24, units: "pixels"})._props.resolution, [6, 12]);
  assert.deepStrictEqual(cm.terminal({cols: 4, rows: 2})._props.resolution, [1, 1]);
});

test("terminal plays keyframes, cell by cell", () => {
  vi.useFakeTimers();
  try {
    const renderer = cm.terminal({cols: 10, rows: 1});
    const root = cm.flow({transition: {duration: 100, ease: "linear"}}).renderer(renderer);
    root
      .data([0, 8])
      .append(cm.keyframe)
      .append(cm.point, {x: (d) => d, y: 0, stroke: "cell(@)"});
    root.render();
    assert.strictEqual(renderer.toString(), "@·········");
    vi.advanceTimersByTime(50);
    assert.strictEqual(renderer.toString(), "····@·····");
    vi.advanceTimersByTime(100);
    assert.strictEqual(renderer.toString(), "········@·");
  } finally {
    vi.useRealTimers();
  }
});

test("terminal.resize(cols, rows) rounds a size in cells down to whole cells", () => {
  const renderer = cm.terminal({cols: 4, rows: 2});
  renderer.resize(6.5, 2);
  assert.strictEqual(renderer._props.cols, 6);
  cm.flow().renderer(renderer).append(cm.point, {x: 5, y: 1, stroke: "cell(@)"}).render();
  assert.strictEqual(renderer.toString(), "······\n·····@");
});
