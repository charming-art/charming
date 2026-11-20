import assert from "node:assert";
import * as cm from "../src/index.js";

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

// A composite shape that records the evaluated channel values it receives at render time.
export function probe() {
  const calls = [];
  const shape = (flow, value) => calls.push(value);
  return [shape, calls];
}

export function assertInDelta(actual, expected, delta = 1e-6) {
  assert.ok(Math.abs(actual - expected) < delta, `${actual} should be within ${delta} of ${expected}`);
}
