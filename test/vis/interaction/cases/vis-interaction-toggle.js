import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// Penguins selected by clicking: a click on a penguin selects it, shift-click adds or removes
// others, and a click on nothing clears them; the penguins selected are outlined, the others fade,
// and a tip describes each one selected.
export async function visInteractionToggle() {
  const penguins = await d3.csv("data/penguins.csv", d3.autoType);
  const measured = penguins.filter((d) => Number.isFinite(d.culmen_length_mm) && Number.isFinite(d.culmen_depth_mm));
  const chosen = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(measured)
    .transform(cm.encode, {x: "culmen_length_mm", y: "culmen_depth_mm", fill: "species"})
    .transform(cm.plane, {fill: {legend: true}})
    .add(cm.circle, {
      r: 3.5,
      fillOpacity: chosen.match(1, 0.25),
      stroke: chosen.match("black", "none", "none"),
      strokeWidth: 1.5,
    })
    .add(cm.toggle, {as: chosen})
    .add(cm.tip, {filter: chosen, title: "species", channels: {Island: "island", Sex: "sex"}});
  root.render();
  return renderer.node();
}
