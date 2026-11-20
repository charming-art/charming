import * as cm from "../../../../src/index.js";
import {population} from "./population.js";

// Grouped columns with a toggle by fill: clicking any bar selects its whole age, across states,
// shift-click adds or removes ages, and the bars of the ages not chosen fade.
export async function visInteractionToggleSeries() {
  const {data, ages} = await population();
  const chosen = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "state", y: "population", fill: "age"})
    .transform(cm.spreadX)
    .transform(cm.stackX, {order: ages})
    .transform(cm.plane, {y: {tickFormat: "s"}, fill: {legend: true}})
    .add(cm.rect, {fillOpacity: chosen.match(1, 0.25)})
    .add(cm.toggle, {as: chosen, shared: "fill"});
  root.render();
  return renderer.node();
}
