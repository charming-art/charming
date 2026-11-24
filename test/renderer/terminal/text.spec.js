import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {CELL_SIZE} from "../../../src/renderer/terminal/constant.js";

// The characters and foregrounds of the first row.
function rowOf(renderer, y = 0) {
  const {cols} = renderer._props;
  return Array.from({length: cols}, (_, x) => {
    const index = (cols * y + x) * CELL_SIZE;
    return [renderer._buffer[index] ?? null, renderer._buffer[index + 1] ?? null];
  });
}

function draw(options, terminal = {cols: 4, rows: 1}) {
  const renderer = cm.terminal(terminal);
  cm.flow().renderer(renderer).append(cm.text, options).render();
  return renderer;
}

test("text with a constant fill colors every character", () => {
  assert.deepStrictEqual(rowOf(draw({text: "ab", x: 1, y: 0, fill: "red"})), [
    [null, null],
    ["a", "rgb(255, 0, 0)"],
    ["b", "rgb(255, 0, 0)"],
    [null, null],
  ]);
});

test("text without a fill draws in the default foreground", () => {
  assert.deepStrictEqual(rowOf(draw({text: "a", x: 0, y: 0}))[0], ["a", "rgb(255, 255, 255)"]);
});

test("text with a cell fill draws its characters with the cell's colors", () => {
  assert.deepStrictEqual(rowOf(draw({text: "ab", x: 0, y: 0, fill: "cell(#, red)"})).slice(0, 2), [
    ["a", "rgb(255, 0, 0)"],
    ["b", "rgb(255, 0, 0)"],
  ]);
});

test("text with a function fill calls it with the column, row, and size of the text", () => {
  const calls = [];
  const fill = (x, y, width, height) => (calls.push([x, y, width, height]), x ? "blue" : "red");
  const row = rowOf(draw({text: "ab", x: 1, y: 0, fill: () => fill}));
  assert.deepStrictEqual(calls, [
    [0, 0, 2, 1],
    [1, 0, 2, 1],
  ]);
  assert.deepStrictEqual(row[1], ["a", "rgb(255, 0, 0)"]);
  assert.deepStrictEqual(row[2], ["b", "rgb(0, 0, 255)"]);
});

test("text draws a wide character, such as an emoji, across two columns, so the next isn't drawn over it", () => {
  assert.strictEqual(draw({text: "a🚀b", x: 0, y: 0}).toString(), "a🚀·b");
  // In double mode, a cell holds a wide character, or a narrow one drawn twice.
  assert.strictEqual(draw({text: "a🚀b", x: 0, y: 0}, {cols: 4, rows: 1, mode: "double"}).toString(), "aa🚀bb··");
});

test("text applies its format", () => {
  assert.strictEqual(draw({text: 0.5, format: (d) => `${d * 100}%`, x: 0, y: 0}).toString(), "50%·");
});

test("text in pixels is placed from its anchor in cells", () => {
  const terminal = {width: 60, height: 12, units: "pixels"};
  // A cell is 6 pixels wide: x: 30 is the boundary before the sixth column.
  assert.strictEqual(draw({text: "ab", x: 30, y: 6, textBaseline: "middle"}, terminal).toString(), "·····ab···");
  assert.strictEqual(
    draw({text: "ab", x: 30, y: 6, textBaseline: "middle", textAlign: "end"}, terminal).toString(),
    "···ab·····",
  );
  assert.strictEqual(
    draw({text: "abc", x: 30, y: 6, textBaseline: "middle", textAlign: "center"}, terminal).toString(),
    "····abc···",
  );
});

test("text turned a quarter reads down a column, aligned like text that isn't turned", () => {
  // One column of five rows; y: 24 is the boundary between the second and the third row.
  const terminal = {width: 6, height: 60, units: "pixels"};
  const turned = {text: "abc", x: 6, y: 24, rotate: -Math.PI / 2, textBaseline: "bottom"};
  assert.strictEqual(draw({...turned, textAlign: "center"}, terminal).toString(), "·\na\nb\nc\n·");
  assert.strictEqual(draw({...turned, textAlign: "middle"}, terminal).toString(), "·\na\nb\nc\n·");
  // Turned up, its end is at the anchor, so it runs down from it.
  assert.strictEqual(draw({...turned, textAlign: "end"}, terminal).toString(), "·\n·\na\nb\nc");
  assert.strictEqual(draw({...turned, textAlign: "right"}, terminal).toString(), "·\n·\na\nb\nc");
});

test("text turned a quarter keeps two columns for a wide character, beside its anchor", () => {
  // Two columns of two rows; x: 12 is the right of the second column, where the text ends.
  const terminal = {width: 12, height: 24, units: "pixels"};
  const turned = {text: "a😀", x: 12, y: 0, rotate: -Math.PI / 2, textAlign: "end", textBaseline: "bottom"};
  assert.strictEqual(draw(turned, terminal).toString(), "a·\n😀·");
  const renderer = cm.terminal(terminal);
  assert.deepStrictEqual(renderer.textBBox(turned), {x: 0, y: 0, width: 12, height: 24});
});

test("text draws an emoji with a skin tone, and a flag, each whole, across two columns", () => {
  assert.strictEqual(draw({text: "a👍🏽🇺🇸", x: 0, y: 0}, {cols: 5, rows: 1}).toString(), "a👍🏽·🇺🇸·");
});

test("a cell draws an emoji with a skin tone whole", () => {
  const renderer = cm.terminal({cols: 2, rows: 1});
  cm.flow().renderer(renderer).append(cm.point, {x: 0, y: 0, stroke: "cell(👍🏽)"}).render();
  assert.strictEqual(renderer.toString(), "👍🏽·");
});

test("text in a figlet font draws its banner", () => {
  const banner = draw({text: "Hi", x: 0, y: 0, fontFamily: "figlet"}, {cols: 10, rows: 6}).toString();
  assert.strictEqual(banner.split("\n").length, 6);
  assert.match(banner, /\|_\|/);
});

test("text in an unknown figlet font throws an error that names the fonts", () => {
  assert.throws(
    () => draw({text: "Hi", x: 0, y: 0, fontFamily: "figlet comic"}),
    /Unknown figlet font: comic; use "figlet" or "figlet standard" or "figlet ghost"/,
  );
});

test("text in a figlet font is drawn as text by other renderers", () => {
  const renderer = cm.canvas({width: 10, height: 10});
  assert.doesNotThrow(() => cm.flow().renderer(renderer).append(cm.text, {text: "Hi", fontFamily: "figlet"}).render());
});
