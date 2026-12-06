import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// The Nightingale chart with a shared tip, like the stacked bars: cm.nearestX with shared: "x" selects
// every wedge of the month nearest the pointer by angle, which stay while the other months fade,
// and one tip lists its causes of mortality, beside a spoke at the month.
export async function visInteractionRoseStacked() {
  const data = await d3.csv("data/nightingale.csv", d3.autoType);
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 640});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "Month", y: "Death", fill: "Type"})
    .transform(cm.spreadX, {sort: false})
    .transform(cm.stackY, {reverse: true})
    .transform(cm.polar, {
      x: {axis: true},
      fill: {
        domain: ["Disease", "Wounds", "Other"],
        range: ["rgb(251, 106, 74)", "rgb(107, 174, 214)", "rgb(150, 150, 150)"],
        legend: true,
      },
    })
    .add(cm.wedge, {stroke: "white", fillOpacity: hover.match(1, 0.3)})
    .add(cm.nearestX, {as: hover, shared: "x"})
    .add(cm.tip, {filter: hover, shared: true, rule: true});
  root.render();
  return renderer.node();
}
