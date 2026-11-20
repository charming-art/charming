import * as cm from "../../../../src/index.js";
import {stocks} from "../../cases/stocks.js";

// The multi-line chart in polar coordinates with a shared tip: cm.nearestX with shared: "x" selects every
// stock at the date nearest the pointer by angle, a dot marks each on its line, and one tip lists
// them, beside a spoke at the date.
export async function visInteractionPolarMultiLine() {
  const data = await stocks();
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 640});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "Date", y: "Close", stroke: "Symbol"})
    .transform(cm.polar, {
      innerRadius: 0.2,
      x: {axis: "outer"},
      y: {type: "linear", axis: true},
      stroke: {legend: true},
    })
    .add(cm.lineRadial)
    .add(cm.circle, {filter: hover, r: 3.5, fill: "stroke", stroke: "white", strokeWidth: 1})
    .add(cm.nearestX, {as: hover, shared: "x"})
    .add(cm.tip, {filter: hover, shared: true, rule: true, format: {Close: (d) => d.toFixed(2)}});
  root.render();
  return renderer.node();
}
