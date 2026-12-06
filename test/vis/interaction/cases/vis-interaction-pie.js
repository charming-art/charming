import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// A pie with a tip: cm.nearest picks the slice under the pointer, in polar terms, by its angles and
// radii; the others fade by hover.match, and a tip points at the middle of the slice.
export async function visInteractionPie() {
  return pie({});
}

export async function pie(options) {
  const data = await d3.csv("data/access.csv", d3.autoType);
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 640});
  const root = cm.flow().renderer(renderer);
  root
    .data(data)
    .transform(cm.encode, {x: "value", fill: "name"})
    .transform(cm.stackX)
    .transform(cm.polar, options)
    .add(cm.wedge, {stroke: "white", fillOpacity: hover.match(1, 0.3)})
    .add(cm.nearest, {as: hover})
    .add(cm.tip, {filter: hover, title: "name", channels: {Visits: "value"}});
  root.render();
  return renderer.node();
}
