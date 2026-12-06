import * as d3 from "d3";
import * as cm from "../../../../src/index.js";

// GoFish's scatter plot with pie glyphs with a tip: each lake is a pie of its catch by species,
// nested at its location, and cm.nearest picks the slice under the pointer in the pie there, for a
// tip of its lake, species and count.
export async function visInteractionPieGlyphs() {
  const lakes = await d3.csv("data/seafood-locations.csv", d3.autoType);
  const seafood = await d3.csv("data/seafood.csv", d3.autoType);
  const hover = cm.selection();
  const renderer = cm.svg({width: 640, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(lakes)
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane, {margin: 40, marginLeft: 60})
    .append(cm.g)
    .data((lake) => seafood.filter((d) => d.lake === lake.lake))
    .transform(cm.encode, {x: "count", fill: "species"})
    .transform(cm.stackX)
    .transform(cm.polar, {width: 40, height: 40, resolve: {x: "independent"}})
    .add(cm.wedge, {stroke: "white", fillOpacity: hover.match(1, 0.5)})
    .add(cm.nearest, {as: hover, maxDistance: 4})
    .add(cm.tip, {filter: hover, title: "lake", channels: {Species: "species", Count: "count"}});
  root.render();
  return renderer.node();
}
