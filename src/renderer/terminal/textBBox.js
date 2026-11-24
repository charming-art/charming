import figlet from "figlet";
const {textSync} = figlet;
import {figletOf} from "./font.js";
import {graphemes} from "../../core/textWidth.js";
import {layoutOf} from "./cell.js";

// The lines of a text as characters, and their size in columns and rows, a wide character taking
// two columns in single mode.
export function linesOf(matrix, mode) {
  const lines = matrix.split("\n").map((line) => {
    const chars = graphemes(line);
    return {chars, ...layoutOf(chars, mode)};
  });
  return {lines, width: Math.max(...lines.map((l) => l.width)), height: lines.length};
}

// In cells, the box of a text from its position, by its alignment and baseline.
export function bboxOf(matrix, {x, y, textAlign, textBaseline}, mode) {
  const {lines, width, height} = linesOf(matrix, mode);
  const startX = textAlign === "end" ? x - width : textAlign === "center" ? x - width / 2 : x;
  const startY = textBaseline === "bottom" ? y - height : textBaseline === "middle" ? y - height / 2 : y;
  return {lines, x: startX, y: startY, width, height};
}

// In pixels, the text is placed from its anchor in cells, a character per cell: it starts on the
// cell after the anchor, ends on the cell before it, or is centered on it, and likewise for rows.
// An anchor on the boundary of two cells takes the one after it, even if computing it left it a
// hair before, as shapes do, so that labels line up with their ticks.
const round = (v) => Math.round(v + 1e-6);

export function columnOf(cx, width, textAlign) {
  if (textAlign === "end" || textAlign === "right") return round(cx - 0.5) - (width - 1);
  if (textAlign === "center" || textAlign === "middle") return round(cx - (width - 1) / 2);
  return round(cx + 0.5);
}

export function rowOf(cy, height, textBaseline) {
  if (textBaseline === "middle") return round(cy - (height - 1) / 2);
  if (textBaseline === "top" || textBaseline === "hanging") return round(cy + 0.5);
  return round(cy - 0.5) - (height - 1);
}

// Text turned a quarter, such as the label of a y-axis, as a column of characters read top to
// bottom, where the turned text would be: its alignment places it along the column, and its
// baseline beside it.
const turns = {
  [-1]: {align: {start: "bottom", end: "top", center: "middle"}, baseline: {bottom: "end", top: "start"}},
  [1]: {align: {start: "top", end: "bottom", center: "middle"}, baseline: {bottom: "start", top: "end"}},
};

// The alignments that mean the same, as for text that isn't turned.
const aligns = {left: "start", right: "end", middle: "center"};

function turnOf(rotate) {
  if (!rotate) return;
  const k = rotate / (Math.PI / 2);
  if (Math.abs(Math.abs(k) - 1) < 1e-6) return turns[Math.sign(k)];
}

// In pixels, the cells of a text from its anchor in cells: its lines, the column and row it starts
// at, and its size. A turned text is a line per character, as wide as its widest, two columns for
// a wide one in single mode.
export function placeOf(matrix, {cx, cy, textAlign, textBaseline, rotate}, mode) {
  let {lines, width, height} = linesOf(matrix, mode);
  const turn = turnOf(rotate);
  if (turn) {
    lines = lines.flatMap((l) => l.chars).map((ch) => ({chars: [ch], ...layoutOf([ch], mode)}));
    width = Math.max(0, ...lines.map((l) => l.width));
    height = lines.length;
  }
  const col = turn ? columnOf(cx, width, turn.baseline[textBaseline] ?? "center") : columnOf(cx, width, textAlign);
  const row = turn
    ? rowOf(cy, height, turn.align[aligns[textAlign] ?? textAlign] ?? turn.align.start)
    : rowOf(cy, height, textBaseline);
  return {lines, col, row, width, height};
}

// Returns the lines of text to draw: the text itself, or, in a figlet font, such as "figlet ghost",
// its ASCII-art banner.
export function textOf(text, fontFamily) {
  const font = figletOf(fontFamily);
  return font ? textSync(text + "", {font}) : text + "";
}

// The box of a text as it's drawn: in cells, from its position; in pixels, the cells it's placed
// in, as text is drawn, in pixels.
export function terminal$textBBox({
  text,
  fontFamily,
  textAlign = "start",
  textBaseline = "top",
  x = 0,
  y = 0,
  rotate,
} = {}) {
  const matrix = textOf(text, fontFamily);
  const {units, mode, cellWidth = 1, cellHeight = 1} = this?._props ?? {};
  if (units !== "pixels") {
    const {x: bx, y: by, width, height} = bboxOf(matrix, {x, y, textAlign, textBaseline}, mode);
    return {x: bx, y: by, width, height};
  }
  // The center of the first cell is at half a cell, as shapes are drawn in pixels.
  const [cx, cy] = [x / cellWidth - 0.5, y / cellHeight - 0.5];
  const {col, row, width, height} = placeOf(matrix, {cx, cy, textAlign, textBaseline, rotate}, mode);
  return {x: col * cellWidth, y: row * cellHeight, width: width * cellWidth, height: height * cellHeight};
}

// The width of a text as the terminal draws it, a cell per character, two for a wide one in single
// mode, for charts to measure their text by, such as for their margins and legends: in pixels, a
// cell's width each.
export function terminal$textWidth(text) {
  const {units, mode, cellWidth = 1} = this._props;
  const {width} = layoutOf(graphemes(`${text}`), mode);
  return units === "pixels" ? width * cellWidth : width;
}

// The height of a line of text as the terminal draws it, a row, for charts to lay out lines by.
export function terminal$lineHeight() {
  const {units, cellHeight = 1} = this._props;
  return units === "pixels" ? cellHeight : 1;
}
