import {color as d3Color} from "d3-color";

const colorByValue = new Map();

// The CSS keyword currentColor is the color of the text, black by default, as on Canvas.
function isCurrentColor(value) {
  return /^currentcolor$/i.test(value);
}

function isNone(value) {
  return /^none$/i.test(value);
}

// The functions that write paints d3-color doesn't read, which a renderer reads, registered with
// paintFunction, such as the terminal's cell(…). Other strings that look like calls, such as the
// field "GDP(USD)", aren't colors; neither are CSS's newer color functions, such as oklch(…), which
// renderers can't yet turn into RGB.
const paintFunctions = new Set();

export function paintFunction(name) {
  paintFunctions.add(name.toLowerCase());
}

// Whether a value is a color, including none and currentColor, or a paint function.
export function isColor(value) {
  value = `${value}`.toLowerCase().trim();
  if (value === "none" || value === "currentcolor" || d3Color(value) !== null) return true;
  return paintFunctions.has(/^([a-z][\w-]*)\(.*\)$/s.exec(value)?.[1]);
}

export function rgba(value) {
  if (colorByValue.has(value)) return colorByValue.get(value);
  const color = d3Color(isCurrentColor(value) ? "black" : value).rgb();
  colorByValue.set(value, color);
  return color;
}

export function normalizeColor(color, opacity) {
  if (color === undefined) return color;
  if (color === "transparent" || isNone(color)) return [0, 0, 0, 0];
  const {r, g, b, opacity: a} = rgba(color);
  return [r, g, b, ((opacity ?? a ?? 1) * 255) | 0];
}

export function normalizeColorString(color, opacity) {
  if (typeof color !== "string") return color;
  const [r, g, b, a] = normalizeColor(color, opacity);
  return `rgba(${r},${g},${b},${a / 255})`;
}
