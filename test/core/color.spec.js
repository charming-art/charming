import assert from "node:assert";
import {test} from "vitest";
import {isColor, normalizeColor, normalizeColorString, paintFunction} from "../../src/core/color.js";

test("normalizeColor(color) returns transparent for none", () => {
  assert.deepStrictEqual(normalizeColor("none"), [0, 0, 0, 0]);
  assert.deepStrictEqual(normalizeColor("None", 0.5), [0, 0, 0, 0]);
});

test("normalizeColor(color) returns black for currentColor", () => {
  assert.deepStrictEqual(normalizeColor("currentColor"), [0, 0, 0, 255]);
  assert.deepStrictEqual(normalizeColor("currentcolor", 0.5), [0, 0, 0, 127]);
});

test("normalizeColorString(color) returns a CSS color for none and currentColor", () => {
  assert.strictEqual(normalizeColorString("none"), "rgba(0,0,0,0)");
  assert.strictEqual(normalizeColorString("currentColor"), "rgba(0,0,0,1)");
});

test("isColor(value) is true for colors, none and currentColor", () => {
  assert.strictEqual(isColor("steelblue"), true);
  assert.strictEqual(isColor("#fff"), true);
  assert.strictEqual(isColor("None"), true);
  assert.strictEqual(isColor("currentColor"), true);
  assert.strictEqual(isColor("species"), false);
});

test("isColor(value) is true for the color functions d3-color reads, not other strings that look like calls", () => {
  assert.strictEqual(isColor("rgb(1, 2, 3)"), true);
  assert.strictEqual(isColor("hsl(0, 50%, 50%)"), true);
  assert.strictEqual(isColor("GDP(USD)"), false);
  assert.strictEqual(isColor("log(value)"), false);
});

test("isColor(value) is false for CSS color functions that renderers can't turn into RGB yet", () => {
  assert.strictEqual(isColor("oklch(70% 0.1 200)"), false);
  assert.strictEqual(isColor("color-mix(in srgb, red, blue)"), false);
});

test("isColor(value) is true for the paint functions a renderer registers", () => {
  assert.strictEqual(isColor("swatch(1)"), false);
  paintFunction("swatch");
  assert.strictEqual(isColor("swatch(1)"), true);
});
