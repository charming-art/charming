import * as cm from "../../../../src/index.js";
import {population} from "./population.js";

// Stacked columns with a shared tip: cm.nearestX with shared: "x" selects the whole column of the state
// nearest the pointer, the other columns fade by hover.match, and one tip lists its ages, in the
// order of the color scale.
export async function visInteractionStackedBars() {
  const {data, ages} = await population();
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "state", y: "population", fill: "age"})
    .transform(cm.spreadX)
    .transform(cm.stackY, {order: ages})
    .transform(cm.plane, {y: {tickFormat: "s"}, fill: {legend: true}})
    .add(cm.rect, {fillOpacity: hover.match(1, 0.3)})
    .add(cm.nearestX, {as: hover, shared: "x"})
    .add(cm.tip, {filter: hover, shared: true, anchor: "middle"});
  root.render();
  return renderer.node();
}
