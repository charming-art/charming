import * as cm from "../../../../src/index.js";
import {stocks} from "../../cases/stocks.js";

// The multi-line chart turned vertical, the dates along y: cm.nearestY with shared: "y" selects every
// stock at the date nearest the pointer along y, a dot marks each on its line, and one tip shared
// along y lists them, under the date, with a rule across it.
export async function visInteractionMultiLineY() {
  const data = await stocks();
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 640});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "Close", y: "Date", stroke: "Symbol"})
    .transform(cm.plane, {x: {grid: true}, stroke: {legend: true}})
    .add(cm.lineX)
    .add(cm.circle, {filter: hover, r: 3.5, fill: "stroke", stroke: "white", strokeWidth: 1})
    .add(cm.nearestY, {as: hover, shared: "y"})
    .add(cm.tip, {filter: hover, shared: "y", rule: true, anchor: "right", format: {Close: (d) => d.toFixed(2)}});
  root.render();
  return renderer.node();
}
