import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// Two interactors over one scatterplot of penguins: a brush selects the penguins in the extent
// dragged, which keep their colors while the others turn gray, and a tip describes the penguin
// nearest the pointer, if it's brushed, or any while nothing is.
export async function visInteractionBrushScatter() {
  const penguins = await d3.csv("data/penguins.csv", d3.autoType);
  const measured = penguins.filter((d) => Number.isFinite(d.culmen_length_mm) && Number.isFinite(d.culmen_depth_mm));
  const brush = cm.selection();
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(measured)
    .transform(cm.encode, {x: "culmen_length_mm", y: "culmen_depth_mm", fill: "species"})
    .transform(cm.plane, {fill: {legend: true}})
    .add(cm.circle, {r: 3, fill: brush.match((d) => d.fill, "#ccc")})
    .add(cm.brush, {as: brush})
    .add(cm.nearest, {as: hover})
    .add(cm.tip, {
      filter: (d) => hover.test(d) && brush.test(d, {empty: true}),
      title: "species",
      channels: {Island: "island", Sex: "sex"},
    });
  root.render();
  return renderer.node();
}
