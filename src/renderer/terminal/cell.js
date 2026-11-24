import {NULL_VALUE} from "./constant.js";
import {color as d3Color} from "d3-color";
import {normalizeColor, paintFunction} from "../../core/color.js";

// A cell is a paint, a constant like a color rather than a field.
paintFunction("cell");

// The character of a cell drawn as one that follows its shape: by slope along a line, by side
// along an outline, or "*" for a point.
export const AUTO_CHAR = 0;

const defaultForeground = "#fff";

const segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter() : null;

// The first character of a string as seen, such as an emoji with its modifiers.
function firstCharacter(string) {
  if (!string) return "";
  if (segmenter) return segmenter.segment(string)[Symbol.iterator]().next().value.segment;
  return Array.from(string)[0];
}

// The columns a character takes: two for a wide one, such as an emoji or a CJK character, in single
// mode, else one, as a cell of double mode holds it.
export function columnsOf(ch, mode) {
  return mode !== "double" && isWide(firstCharacter(ch)) ? 2 : 1;
}

// The columns of the characters of a line, and the column each starts at.
export function layoutOf(chars, mode) {
  const starts = [];
  let width = 0;
  for (const ch of chars) {
    starts.push(width);
    width += columnsOf(ch, mode);
  }
  return {starts, width};
}

// Whether a character fills two columns, such as an emoji or a CJK character.
const wideCharacter =
  /[\p{Emoji_Presentation}\u{FE0F}\u{1100}-\u{115F}\u{2E80}-\u{303E}\u{3041}-\u{33FF}\u{3400}-\u{4DBF}\u{4E00}-\u{9FFF}\u{A000}-\u{A4CF}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FE30}-\u{FE4F}\u{FF00}-\u{FF60}\u{FFE0}-\u{FFE6}\u{20000}-\u{3FFFD}]/u;

export function isWide(ch) {
  return wideCharacter.test(ch);
}

// Splits at the commas outside parentheses, so that a color such as rgb(1, 2, 3) stays whole.
function splitArguments(string) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < string.length; i++) {
    const c = string[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      parts.push(string.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(string.slice(start));
  return parts.map((d) => d.trim());
}

// A cell, cell(ch, fg, bg), as {ch, fg, bg}, or undefined if the string isn't one. The character
// is read as it is, the first after the parenthesis, so that cell(,, red) is a red comma, with a
// second unless it's the comma before the colors, for a cell of two characters in double mode;
// the foreground and the background are optional.
export function parseCell(string) {
  if (typeof string !== "string") return;
  const match = /^\s*cell\((.*)\)\s*$/is.exec(string);
  if (!match) return;
  const inner = match[1];
  let ch = firstCharacter(inner) || " ";
  const second = firstCharacter(inner.slice(ch.length));
  if (second && second !== ",") ch += second;
  const rest = inner.slice(ch.length);
  const [fg, bg] = rest.trim().startsWith(",") ? splitArguments(rest.trim().slice(1)) : [];
  return {ch, fg: fg || undefined, bg: bg || undefined};
}

function isNone(color) {
  return color == null || /^(none|transparent)$/i.test(color);
}

function checkColor(color) {
  if (typeof color === "string" && (/^currentcolor$/i.test(color) || d3Color(color))) return;
  throw new Error(`Unknown terminal color: ${JSON.stringify(color)}.`);
}

// The color under the cells, for a clear's fill: a color, or the background of a cell.
export function backgroundOf(fill) {
  const cell = parseCell(fill);
  const color = cell ? cell.bg : fill;
  if (isNone(color)) return "#000";
  checkColor(color);
  return color;
}

// A color as a 24-bit number. A cell can't be see-through, so a color with an opacity is blended
// into the background instead, such as a faint grid.
function encodeColor(color, opacity = 1, background = "#000") {
  if (isNone(color)) return NULL_VALUE;
  checkColor(color);
  // The current color of the terminal is its default foreground, not black as on Canvas.
  if (/^currentcolor$/i.test(color)) color = defaultForeground;
  let [r, g, b, a] = normalizeColor(color);
  const k = Math.max(0, Math.min(1, (opacity ?? 1) * (a / 255)));
  if (k < 1) {
    const [r0, g0, b0] = normalizeColor(isNone(background) ? "#000" : background);
    [r, g, b] = [r0 + (r - r0) * k, g0 + (g - g0) * k, b0 + (b - b0) * k].map(Math.round);
  }
  return b + (g << 8) + (r << 16);
}

// A cell holds two code points: up to two characters, or a wide character, such as an emoji or a
// CJK character, which fills two columns and is marked by the high bits of its first code point. A
// wide character of two code points, such as an emoji with a skin tone or a flag, keeps both;
// longer sequences, such as an emoji joined to others, keep their first two.
function encodeChar(ch) {
  if (ch === AUTO_CHAR) return [AUTO_CHAR, NULL_VALUE];
  const first = firstCharacter(ch);
  if (isWide(first)) {
    const [n, n1 = NULL_VALUE] = Array.from(first, (c) => c.codePointAt(0));
    return [n + 0xf0000000, n1];
  }
  const [n, n1 = NULL_VALUE] = Array.from(ch)
    .slice(0, 2)
    .map((ch) => ch.codePointAt(0));
  return [n, n1];
}

function encode({ch, fg, bg}, opacity, background) {
  return [...encodeChar(ch), encodeColor(fg, opacity, background), encodeColor(bg, opacity, background)];
}

// The cell that a paint draws, encoded for the backend as [ch, ch1, fg, bg], or undefined if it
// draws nothing. A paint is a cell, such as "cell(#, orange)", or a color: a fill colors the
// background, a stroke draws a character that follows its shape in that color, and a text draws
// its characters in that color. An opacity blends its colors into the background; 0 draws nothing.
export function cellOf(paint, role = "stroke", ch, opacity, background) {
  if (isNone(paint) || opacity === 0) return;
  const cell = parseCell(paint);
  if (cell) return encode({ch: ch ?? cell.ch, fg: cell.fg ?? defaultForeground, bg: cell.bg}, opacity, background);
  if (typeof paint !== "string" || !(/^currentcolor$/i.test(paint) || d3Color(paint))) {
    throw new Error(
      `Unknown terminal paint: ${JSON.stringify(paint)}; use a color or a cell, such as "cell(#, orange)".`,
    );
  }
  if (role === "fill") return encode({ch: " ", bg: paint}, opacity, background);
  return encode({ch: ch ?? AUTO_CHAR, fg: paint}, opacity, background);
}
