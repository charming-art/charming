import assert from "node:assert";
import {test} from "vitest";
import "../install-canvas-mock.js";
import * as cm from "../../src/index.js";
import {lineHeight, measuring, room, textWidth} from "../../src/core/textWidth.js";

test("textWidth(value, fontSize) estimates the width of a text from the widths of its characters", () => {
  assert.strictEqual(textWidth("ab", 10), 11.9);
  assert.strictEqual(textWidth("ab", 20), 23.8);
});

test("measuring(renderer, draw) measures text with the renderer while draw runs, if it measures text", () => {
  const renderer = {textWidth: (text) => text.length * 6};
  assert.strictEqual(
    measuring(renderer, () => textWidth("abc", 10)),
    18,
  );
  assert.strictEqual(textWidth("abc", 10), 17.6);
  assert.strictEqual(
    measuring({}, () => textWidth("abc", 10)),
    17.6,
  );
});

test("a flow drawn on the terminal measures its text by the terminal's cells", () => {
  const widths = [];
  const renderer = cm.terminal({width: 60, height: 24, units: "pixels"});
  const probe = cm.shape(() => widths.push(textWidth("Leisure", 10)));
  cm.flow().renderer(renderer).append(probe).render();
  assert.deepStrictEqual(widths, [42]);
});

test("lineHeight(height) is the renderer's line of text while it draws, if it lays lines out, else height", () => {
  assert.strictEqual(lineHeight(14), 14);
  assert.strictEqual(
    measuring({textWidth: () => 0, lineHeight: () => 12}, () => lineHeight(14)),
    12,
  );
  assert.strictEqual(
    measuring({textWidth: () => 0}, () => lineHeight(14)),
    14,
  );
});

test("room(px, axis) is a step of the renderer's resolution while it draws, if it's larger, else px", () => {
  assert.strictEqual(room(3, "x"), 3);
  const renderer = {_props: {resolution: [6, 12]}};
  assert.strictEqual(
    measuring(renderer, () => room(3, "x")),
    6,
  );
  assert.strictEqual(
    measuring(renderer, () => room(3, "y")),
    12,
  );
  assert.strictEqual(
    measuring(renderer, () => room(20, "x")),
    20,
  );
});
