import assert from "node:assert";
import {test} from "vitest";
import {AUTO_CHAR, backgroundOf, cellOf, isWide, parseCell} from "../../../src/renderer/terminal/cell.js";
import {isColor} from "../../../src/core/color.js";
import {NULL_VALUE} from "../../../src/renderer/terminal/constant.js";

const code = (ch) => ch.codePointAt(0);

test("parseCell(string) parses a character, a foreground and a background", () => {
  assert.deepStrictEqual(parseCell("cell(#, orange, black)"), {ch: "#", fg: "orange", bg: "black"});
  assert.deepStrictEqual(parseCell("cell(#, orange)"), {ch: "#", fg: "orange", bg: undefined});
  assert.deepStrictEqual(parseCell("cell(#)"), {ch: "#", fg: undefined, bg: undefined});
});

test("parseCell(string) reads the character as it is, even a comma or a parenthesis", () => {
  assert.deepStrictEqual(parseCell("cell(,, red)"), {ch: ",", fg: "red", bg: undefined});
  assert.deepStrictEqual(parseCell("cell(), red)"), {ch: ")", fg: "red", bg: undefined});
  assert.deepStrictEqual(parseCell("cell( , , blue)"), {ch: " ", fg: undefined, bg: "blue"});
});

test("parseCell(string) keeps a second character, for a cell in double mode", () => {
  assert.strictEqual(parseCell("cell( +)").ch, " +");
  assert.strictEqual(parseCell("cell(ab, red)").ch, "ab");
});

test("parseCell(string) keeps colors with commas whole", () => {
  assert.deepStrictEqual(parseCell("cell(*, rgb(1, 2, 3), hsl(0, 0%, 0%))"), {
    ch: "*",
    fg: "rgb(1, 2, 3)",
    bg: "hsl(0, 0%, 0%)",
  });
});

test("parseCell(string) reads an emoji with its modifiers as one character", () => {
  assert.strictEqual(parseCell("cell(👍🏽)").ch, "👍🏽");
});

test("parseCell(value) returns undefined for what isn't a cell", () => {
  assert.strictEqual(parseCell("red"), undefined);
  assert.strictEqual(parseCell({ch: "#"}), undefined);
});

test("isWide(ch) is true for emoji and CJK characters", () => {
  assert.strictEqual(isWide("🚀"), true);
  assert.strictEqual(isWide("中"), true);
  assert.strictEqual(isWide("a"), false);
  assert.strictEqual(isWide("é"), false);
  assert.strictEqual(isWide("©"), false);
});

test("cellOf(cell) encodes the character, the foreground and the background", () => {
  assert.deepStrictEqual(cellOf("cell(a, rgb(1, 2, 3), none)"), [
    code("a"),
    NULL_VALUE,
    (1 << 16) + (2 << 8) + 3,
    NULL_VALUE,
  ]);
});

test("cellOf(cell) draws in the default foreground, for a missing or current color", () => {
  assert.strictEqual(cellOf("cell(a)")[2], 0xffffff);
  assert.strictEqual(cellOf("cell(a, currentColor)")[2], 0xffffff);
});

test('cellOf(color, "fill") colors the background of a blank cell', () => {
  assert.deepStrictEqual(cellOf("red", "fill"), [code(" "), NULL_VALUE, NULL_VALUE, 0xff0000]);
});

test('cellOf(color, "stroke") draws a character that follows the shape in that color', () => {
  assert.deepStrictEqual(cellOf("red", "stroke"), [AUTO_CHAR, NULL_VALUE, 0xff0000, NULL_VALUE]);
});

test("cellOf(paint, role, ch) draws the given character, such as a text's", () => {
  assert.strictEqual(cellOf("red", "text", "x")[0], code("x"));
  assert.strictEqual(cellOf("cell(#, red)", "text", "x")[0], code("x"));
});

test("cellOf(paint) draws nothing for none, transparent or a missing paint", () => {
  assert.strictEqual(cellOf(undefined), undefined);
  assert.strictEqual(cellOf(null), undefined);
  assert.strictEqual(cellOf("none"), undefined);
  assert.strictEqual(cellOf("transparent", "fill"), undefined);
});

test("cellOf(paint) marks a wide character", () => {
  assert.strictEqual(cellOf("cell(🚀)")[0], code("🚀") + 0xf0000000);
});

test("cellOf(paint) throws an error for an object, as cells were before", () => {
  assert.throws(() => cellOf({ch: "#"}), /Unknown terminal paint.*cell\(#, orange\)/);
  assert.throws(() => cellOf("notacolor"), /Unknown terminal paint/);
});

test("a cell is a color for the flow, so that a paint isn't read as a field", () => {
  assert.strictEqual(isColor("cell(#, orange)"), true);
  assert.strictEqual(isColor("cell(,, red)"), true);
});

test("cellOf(cell) throws an error for an unknown color in a cell", () => {
  assert.throws(() => cellOf("cell(#, orang)"), /Unknown terminal color: "orang"/);
  assert.throws(() => cellOf("cell(#, red, blu)", "fill"), /Unknown terminal color: "blu"/);
});

test("cellOf(cell) draws a pair with a wide character as its first character only", () => {
  assert.deepStrictEqual(cellOf("cell(a😀)").slice(0, 2), [code("a"), code("😀")]);
  assert.strictEqual(cellOf("cell(😀a)")[0], code("😀") + 0xf0000000);
});

test("backgroundOf(fill) is a color, or the background of a cell", () => {
  assert.strictEqual(backgroundOf("navy"), "navy");
  assert.strictEqual(backgroundOf("cell(., gray, navy)"), "navy");
  assert.strictEqual(backgroundOf("cell(.)"), "#000");
  assert.throws(() => backgroundOf("nope"), /Unknown terminal color/);
});

test("cellOf(cell) keeps a wide character of two code points, such as an emoji with a skin tone", () => {
  const [n, n1] = cellOf("cell(👍🏽)");
  assert.strictEqual(n, code("👍") + 0xf0000000);
  assert.strictEqual(n1, 0x1f3fd);
  const [f, f1] = cellOf("cell(🇺🇸)");
  assert.strictEqual(f, 0x1f1fa + 0xf0000000);
  assert.strictEqual(f1, 0x1f1f8);
});

test("cellOf(cell) throws an error for CSS colors it can't turn into RGB yet", () => {
  assert.throws(() => cellOf("cell(#, oklch(70% 0.1 200))"), /Unknown terminal color/);
});
