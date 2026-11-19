import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// Plot's simple line chart with a tip: cm.nearestX selects the day nearest the pointer along x, a
// dot marks it on the line, and a tip shows its date and close, both drawn by filter: hover.
export async function visInteractionLine() {
  const aapl = await d3.csv("data/aapl.csv", d3.autoType);
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(aapl)
    .transform(cm.encode, {x: "Date", y: "Close"})
    .transform(cm.plane, {y: {grid: true}})
    .add(cm.lineY)
    .add(cm.circle, {filter: hover, r: 4, fill: "steelblue", stroke: "white", strokeWidth: 1.5})
    .add(cm.nearestX, {as: hover})
    .add(cm.tip, {filter: hover});
  root.render();
  return renderer.node();
}
