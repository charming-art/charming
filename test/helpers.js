import assert from "node:assert";
import * as cm from "../src/index.js";
import {widthOf} from "../src/vis/shape/axisUtils.js";

export function renderPretext({
  texts,
  lines,
  width = 400,
  height = 400,
  fontSize = 16,
  fontFamily = "Inter",
  fontStyle = "normal",
  fontVariant = "normal",
  fontWeight = "normal",
  path,
}) {
  return cm.SVG`<svg ${{
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    overflow: "visible",
  }}>
    <path ${{
      d: path,
      fill: "none",
      stroke: "black",
      stroke_width: 1,
    }}/>
    <line ${{
      data: lines,
      x1: (line) => line[0][0],
      y1: (line) => line[0][1],
      x2: (line) => line[1][0],
      y2: (line) => line[1][1],
      stroke: "black",
      stroke_width: 1,
    }}/>
    <text ${{
      data: texts,
      text_anchor: "middle",
      dominant_baseline: "central",
      font_size: `${fontSize}px`,
      font_family: fontFamily,
      font_style: fontStyle,
      font_variant: fontVariant,
      font_weight: fontWeight,
      transform: (text) => `translate(${text.x}, ${text.y}) rotate(${text.angle})`,
      textContent: (text) => text.text,
    }}/>
  </svg>`;
}

let createRenderer = ({width, height}) => cm.canvas({width, height, dpi: 1});

// Renders a flow, 200 × 200 by default; a size given without a width or a height leaves it to the
// flow, such as {width: 640} for a chart as tall as it asks.
export function renderFlow(draw, {width, height} = {width: 200, height: 200}) {
  const renderer = createRenderer({width, height});
  const root = cm.flow().renderer(renderer);
  draw(root, width, height);
  root.render();
  return renderer.node();
}

// Returns a case that renders the flow of the given case with an SVG renderer instead.
export function withSVG(render) {
  return async () => {
    const previous = createRenderer;
    createRenderer = cm.svg;
    try {
      return await render();
    } finally {
      createRenderer = previous;
    }
  };
}

// Renders with a terminal renderer and returns its canvas. The canvas's toString
// returns the character grid, which the snapshot runner stores instead of draw calls.
export function renderTerminal(draw, options) {
  const renderer = cm.terminal(options);
  const root = cm.flow().renderer(renderer);
  draw(root, renderer._props.width, renderer._props.height);
  root.render();
  const node = renderer.node();
  node.toString = () => renderer.toString();
  return node;
}

// A primitive that records the data of the rows of each group it draws, mapped by map, such as the
// rows a selection chooses: as an array per draw, or, with flat, all in one array. Returns the shape
// and the array of what it drew.
export function recorder({map = (d) => d, flat = false} = {}) {
  const drawn = [];
  const shape = cm.primitive((renderer, I, value, options, group) => {
    const rows = I.map((i) => map(group[i]));
    if (flat) drawn.push(...rows);
    else drawn.push(rows);
  });
  return [shape, drawn];
}

// A composite shape that records the evaluated channel values it receives at render time.
export function probe() {
  const calls = [];
  const shape = (flow, value) => calls.push(value);
  return [shape, calls];
}

export function assertInDelta(actual, expected, delta = 1e-6) {
  assert.ok(Math.abs(actual - expected) < delta, `${actual} should be within ${delta} of ${expected}`);
}

// Asserts that two arrays have the same length, and each value is within delta of the other's.
export function assertAllInDelta(actual, expected, delta = 1e-6) {
  assert.strictEqual(actual.length, expected.length);
  actual.forEach((d, i) => assertInDelta(d, expected[i], delta));
}

// The box of a text an svg renderer drew, measured like Plot's text, by the widths of its
// characters, turned around its anchor, and moved by the translation of its group, if any.
export function textBox(t) {
  const [tx, ty] = (
    t.parentNode
      ?.getAttribute?.("transform")
      ?.match(/translate\(([-\d.]+),\s*([-\d.]+)/)
      ?.slice(1) ?? [0, 0]
  ).map(Number);
  const [x, y, w, h] = [tx + +t.getAttribute("x"), ty + +t.getAttribute("y"), widthOf(t.textContent), 10];
  const anchor = t.getAttribute("text-anchor") ?? "start";
  const baseline = t.getAttribute("dominant-baseline");
  const a = anchor === "end" ? -w : anchor === "middle" ? -w / 2 : 0;
  const b = baseline === "text-before-edge" ? 0 : baseline === "central" ? -h / 2 : -h;
  const rotate = t.getAttribute("transform")?.match(/rotate\(([-\d.]+)/);
  const r = rotate ? (+rotate[1] * Math.PI) / 180 : 0;
  const corners = [
    [a, b],
    [a + w, b],
    [a, b + h],
    [a + w, b + h],
  ].map(([u, v]) => [x + u * Math.cos(r) - v * Math.sin(r), y + u * Math.sin(r) + v * Math.cos(r)]);
  const X = corners.map(([x]) => x);
  const Y = corners.map(([, y]) => y);
  return {text: t.textContent, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y)};
}

// The boxes of the texts of a chart, as textBox measures them.
export function textBoxes(node) {
  return Array.from(node.querySelectorAll("text"), textBox);
}

// Asserts that every text of a chart is inside it, width × height.
export function assertInside(node, width, height) {
  for (const {text, x0, x1, y0, y1} of textBoxes(node)) {
    assert.ok(x0 >= -1e-6 && x1 <= width + 1e-6 && y0 >= -1e-6 && y1 <= height + 1e-6, text);
  }
}
