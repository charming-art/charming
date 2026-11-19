import * as d3 from "d3";
import * as cm from "../../../../src/index.js";
import {barY} from "../../cases/bar-y.js";

// The letter frequency columns drawn by barY, a chart as a mark, with shapes appended to the mark:
// an interactor, the column hovered drawn again in color, and a tip. They're added to its chart,
// in its scales, and each keeps its own node, so hovering draws them again, not the chart.
export async function visInteractionMarkBarY() {
  const alphabet = await d3.csv("data/alphabet.csv", d3.autoType);
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .append(barY, {data: alphabet, encode: {x: "letter", y: "frequency"}, plane: {y: {tickFormat: "%"}}})
    .add(cm.nearestX, {as: hover})
    .add(cm.rect, {filter: hover, fill: "steelblue"})
    .add(cm.tip, {filter: hover});
  root.render();
  return renderer.node();
}
