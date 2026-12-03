import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// Plot's faceted penguins with a tip: the interactor of each panel searches the penguins of the
// panel under the pointer, and the tip is drawn in that panel, inside the chart at its edges.
export async function visInteractionFacets() {
  const penguins = await d3.csv("data/penguins.csv", d3.autoType);
  const measured = penguins.filter((d) => Number.isFinite(d.culmen_length_mm) && Number.isFinite(d.culmen_depth_mm));
  const hover = cm.selection();
  const renderer = cm.svg({height: 360});
  const root = cm.flow().renderer(renderer);
  root
    .data(d3.groups(measured, (d) => d.island))
    .transform(cm.encode, {x: ([island]) => island})
    .transform(cm.spreadX, {padding: 0.1})
    .transform(cm.plane, {width: "auto", x: {label: null, axis: "top", tickSize: 0}})
    .append(cm.g)
    .data(([, rows]) => rows)
    .transform(cm.encode, {x: "culmen_length_mm", y: "culmen_depth_mm", fill: "species"})
    .transform(cm.plane, {x: {axis: "bottom"}, y: {axis: "left"}, fill: {legend: true}})
    .add(cm.annotate(cm.rect), {fill: "none", stroke: "currentColor", strokeOpacity: 0.2})
    .add(cm.circle, {r: 2, fillOpacity: hover.match(1, 0.3)})
    .add(cm.nearest, {as: hover})
    .add(cm.tip, {filter: hover, title: "species", channels: {Sex: "sex", "Body mass": "body_mass_g"}});
  root.render();
  return renderer.node();
}
