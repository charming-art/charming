import * as cm from "../../../../src/index.js";
import {population} from "./population.js";

// Stacked columns with a legend that hides, like ECharts': every age shows at first, and clicking
// an age in the legend hides it, or shows it again, without shift, as the legend is multiple; the
// ages hidden fade in the legend, with fade "chosen", and the stacks are stacked again without them,
// as the data keeps the rows the selection doesn't choose. A double-click shows every age again.
export async function visInteractionLegendHide() {
  const {data, ages} = await population();
  const hidden = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(() => data.filter((d) => !hidden.test({datum: d})))
    .transform(cm.encode, {x: "state", y: "population", fill: "age"})
    .transform(cm.spreadX)
    .transform(cm.stackY, {order: ages})
    .transform(cm.plane, {y: {tickFormat: "s"}, fill: {domain: ages, legend: true}})
    .add(cm.rect)
    .add(cm.legend, {fill: {as: hidden, multiple: true, fade: "chosen"}});
  root.render();
  return renderer.node();
}
