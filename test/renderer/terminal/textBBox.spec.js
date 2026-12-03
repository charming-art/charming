import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";

test("terminal().textBBox({text}) returns the box of plain text, one cell per character", () => {
  const renderer = cm.terminal({cols: 10, rows: 5});
  assert.deepStrictEqual(renderer.textBBox({text: "abc"}), {x: 0, y: 0, width: 3, height: 1});
});

test("terminal().textBBox({text, x, y, textAlign, textBaseline}) aligns the box", () => {
  const renderer = cm.terminal({cols: 10, rows: 5});
  assert.deepStrictEqual(renderer.textBBox({text: "abc", x: 5, y: 2, textAlign: "center", textBaseline: "middle"}), {
    x: 3.5,
    y: 1.5,
    width: 3,
    height: 1,
  });
  assert.deepStrictEqual(renderer.textBBox({text: "abc", x: 5, y: 2, textAlign: "end", textBaseline: "bottom"}), {
    x: 2,
    y: 1,
    width: 3,
    height: 1,
  });
});

test('terminal().textBBox({text, fontFamily}) returns the box of the banner of a figlet font, "standard" by default', () => {
  const renderer = cm.terminal({cols: 10, rows: 5});
  assert.deepStrictEqual(renderer.textBBox({text: "Hi", fontFamily: "figlet"}), {x: 0, y: 0, width: 10, height: 6});
  assert.deepStrictEqual(
    renderer.textBBox({text: "Hi", fontFamily: "figlet standard"}),
    renderer.textBBox({text: "Hi", fontFamily: "figlet"}),
  );
  assert.deepStrictEqual(renderer.textBBox({text: "Hi", fontFamily: "Figlet Ghost"}), {
    x: 0,
    y: 0,
    width: 19,
    height: 9,
  });
});

test("terminal().textBBox({text, fontFamily}) measures text in another font as it is", () => {
  const renderer = cm.terminal({cols: 10, rows: 5});
  assert.deepStrictEqual(renderer.textBBox({text: "Hi", fontFamily: "monospace"}), {x: 0, y: 0, width: 2, height: 1});
});

test("terminal().textBBox({text}) counts a wide character, such as an emoji, as two columns, one cell in double mode", () => {
  assert.deepStrictEqual(cm.terminal({cols: 10, rows: 5}).textBBox({text: "a🚀b"}), {x: 0, y: 0, width: 4, height: 1});
  assert.deepStrictEqual(cm.terminal({cols: 10, rows: 5, mode: "double"}).textBBox({text: "a🚀b"}), {
    x: 0,
    y: 0,
    width: 3,
    height: 1,
  });
});

test("terminal().textBBox({text}) in pixels is the box of the cells the text is drawn in", () => {
  const renderer = cm.terminal({width: 60, height: 24, units: "pixels"});
  // Centered on 30, the boundary of the fifth and the sixth columns: drawn in columns 4 to 6.
  assert.deepStrictEqual(renderer.textBBox({text: "abc", x: 30, y: 0, textAlign: "center"}), {
    x: 24,
    y: 0,
    width: 18,
    height: 12,
  });
});

test("terminal().textWidth(text) is a cell per character, two for a wide one, in the units of the shapes", () => {
  assert.strictEqual(cm.terminal({width: 60, height: 24, units: "pixels"}).textWidth("a👍🏽b"), 24);
  assert.strictEqual(cm.terminal({cols: 10, rows: 2}).textWidth("abc"), 3);
});

test("terminal().lineHeight() is a row, in the units of the shapes", () => {
  assert.strictEqual(cm.terminal({width: 60, height: 24, units: "pixels"}).lineHeight(), 12);
  assert.strictEqual(cm.terminal({cols: 10, rows: 2}).lineHeight(), 1);
});
