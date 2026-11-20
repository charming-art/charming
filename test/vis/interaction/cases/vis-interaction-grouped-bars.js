import * as cm from "../../../../src/index.js";
import {population} from "./population.js";

// Grouped columns with two interactors over the same bars: cm.nearest selects the bar nearest the
// pointer for a tip, and another, shared: "fill", selects every bar of its age, which stay while the
// others fade.
export async function visInteractionGroupedBars() {
  const {data, ages} = await population();
  const hover = cm.selection();
  const age = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "state", y: "population", fill: "age"})
    .transform(cm.spreadX)
    .transform(cm.stackX, {order: ages})
    .transform(cm.plane, {y: {tickFormat: "s"}, fill: {legend: true}})
    .add(cm.rect, {fillOpacity: age.match(1, 0.3)})
    .add(cm.nearest, {as: hover})
    .add(cm.nearest, {as: age, shared: "fill"})
    .add(cm.tip, {filter: hover, title: "state", channels: {Age: "age", Population: "population"}});
  root.render();
  return renderer.node();
}
