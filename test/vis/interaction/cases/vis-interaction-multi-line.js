import * as cm from "../../../../src/index.js";
import {stocks} from "../../cases/stocks.js";

// A multi-line chart with a shared tip: cm.nearestX with shared: "x" selects every stock at the date
// nearest the pointer, a dot marks each on its line, and one tip lists them, with a rule at the date.
export async function visInteractionMultiLine() {
  return multiLine(cm.svg({width: 640, height: 400}));
}

export async function multiLine(renderer) {
  const data = await stocks();
  const hover = cm.selection();
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "Date", y: "Close", stroke: "Symbol"})
    .transform(cm.plane, {y: {grid: true}, stroke: {legend: true}})
    .add(cm.lineY)
    .add(cm.circle, {filter: hover, r: 3.5, fill: "stroke", stroke: "white", strokeWidth: 1})
    .add(cm.nearestX, {as: hover, shared: "x"})
    .add(cm.tip, {filter: hover, shared: true, rule: true, format: {Close: (d) => d.toFixed(2)}});
  root.render();
  return renderer.node();
}
