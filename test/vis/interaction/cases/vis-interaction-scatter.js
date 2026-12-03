import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// Plot's penguins with a tip: cm.nearest selects the penguin nearest the pointer, the others fade
// by hover.match, and a tip titled by its species shows its island and culmen.
export async function visInteractionScatter() {
  const penguins = await d3.csv("data/penguins.csv", d3.autoType);
  const measured = penguins.filter((d) => Number.isFinite(d.culmen_length_mm) && Number.isFinite(d.culmen_depth_mm));
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(measured)
    .transform(cm.encode, {x: "culmen_length_mm", y: "culmen_depth_mm", fill: "species"})
    .transform(cm.plane, {fill: {legend: true}})
    .add(cm.circle, {r: 3, fillOpacity: hover.match(1, 0.2)})
    .add(cm.nearest, {as: hover})
    .add(cm.tip, {
      filter: hover,
      title: "species",
      channels: {Island: "island", "Culmen length": "culmen_length_mm", "Culmen depth": "culmen_depth_mm"},
    });
  root.render();
  return renderer.node();
}
