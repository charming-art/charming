import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// Canis's Nightingale chart with a tip: the causes of mortality stacked by month, and cm.nearest
// picks the wedge under the pointer, among those stacked at its angle, rather than the one whose
// middle is nearer.
export async function visInteractionRose() {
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
    .add(cm.wedge, {stroke: "white", fillOpacity: hover.match(1, 0.4)})
    .add(cm.nearest, {as: hover})
    .add(cm.tip, {filter: hover, title: "Month", channels: {Type: "Type", Deaths: "Death"}});
  root.render();
  return renderer.node();
}
