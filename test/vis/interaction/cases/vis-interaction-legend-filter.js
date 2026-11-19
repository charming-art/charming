import * as cm from "../../../../src/index.js";
import {population} from "./population.js";

// Stacked columns with a legend that filters: clicking ages in the legend keeps only those in the
// stacks, which are stacked again from 0, as the data reads the selection; with none chosen, or
// after a double-click, every age is. The domain of the colors is every age, so that the legend keeps them all.
export async function visInteractionLegendFilter() {
  return legendFilter();
}

export async function legendFilter(transition) {
  const {data, ages} = await population();
  const chosen = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow({transition}).renderer(renderer);
  root
    .data(() => data.filter((d) => chosen.test({datum: d}, {empty: true})))
    .transform(cm.encode, {x: "state", y: "population", fill: "age", key: (d) => `${d.state} ${d.age}`})
    .transform(cm.spreadX)
    .transform(cm.stackY, {order: ages})
    .transform(cm.plane, {y: {tickFormat: "s"}, fill: {domain: ages, legend: true}})
    .add(cm.rect)
    .add(cm.legend, {fill: {as: chosen}});
  root.render();
  return renderer.node();
}
