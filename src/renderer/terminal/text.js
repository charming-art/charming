import {cellOf} from "./cell.js";
import {bboxOf, placeOf, textOf} from "./textBBox.js";

// A function fill is called for each character with its column and row, and the size of the text.
function fillOf(fill, width, height) {
  if (typeof fill === "function") return (x, y) => fill(x, y, width, height);
  return () => fill;
}

function drawChar(renderer, x, y, ch, fill, opacity) {
  const cell = cellOf(fill ?? "currentColor", "text", ch, opacity, renderer._props.background);
  if (!cell) return;
  const backend = renderer._backend;
  backend.noFill();
  backend.stroke(...cell);
  backend.point(x, y);
}

// Draws lines of characters from a column and a row, each character at its column: a wide one,
// such as an emoji, takes two in single mode, so that the next isn't drawn over it.
function drawLines(renderer, lines, col, row, fillAt, opacity) {
  lines.forEach(({chars, starts}, i) => {
    chars.forEach((ch, j) => drawChar(renderer, col + starts[j], row + i, ch, fillAt(j, i), opacity));
  });
}

function drawPixelText(renderer, matrix, {x, y, fill, fillOpacity, textAlign, textBaseline, rotate}) {
  const backend = renderer._backend;
  const [cx, cy] = new Float64Array(renderer._memory.buffer, backend.transform(x, y), 2);
  const {mode} = renderer._props;
  const {lines, col, row, width, height} = placeOf(matrix, {cx, cy, textAlign, textBaseline, rotate}, mode);
  const fillAt = fillOf(fill, width, height);
  backend.pushMatrix();
  backend.resetMatrix();
  drawLines(renderer, lines, col, row, fillAt, fillOpacity);
  backend.popMatrix();
}

function drawText(renderer, matrix, options) {
  const {x = 0, y = 0, fill, fillOpacity, textAlign = "start", textBaseline = "top", rotate} = options;
  if (renderer._props.units === "pixels") {
    return drawPixelText(renderer, matrix, {x, y, fill, fillOpacity, textAlign, textBaseline, rotate});
  }
  const {mode} = renderer._props;
  const {x: startX, y: startY, width, height, lines} = bboxOf(matrix, {x, y, textAlign, textBaseline}, mode);
  drawLines(renderer, lines, startX, startY, fillOf(fill, width, height), fillOpacity);
}

// A text, or, in a figlet font, such as fontFamily: "figlet ghost", its ASCII-art banner.
export function terminal$text({text, format, fontFamily, ...options}) {
  // Like SVG, a format writes the value, and a missing text is empty.
  if (typeof format === "function") text = format(text);
  drawText(this, textOf(text ?? "", fontFamily), options);
}
