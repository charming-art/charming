import * as cm from "../../../../src/index.js";
import {stocks} from "../../cases/stocks.js";

// The multi-line chart with a legend that selects, a cm.legend given a selection as as: clicking a
// stock in the legend highlights its line and fades the others, shift-click compares several, and
// clicking the only one chosen, or a double-click, clears.
export async function visInteractionLegendLines() {
  const data = await stocks();
  const chosen = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "Date", y: "Close", stroke: "Symbol"})
    .transform(cm.plane, {y: {grid: true}, stroke: {legend: true}})
    .add(cm.lineY, {strokeOpacity: chosen.match(1, 0.15)})
    .add(cm.legend, {stroke: {as: chosen}});
  root.render();
  return renderer.node();
}
