import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";
import {attributes, phones} from "./vis-radar-phones.js";

// Plot's radar chart of phones (https://observablehq.com/@observablehq/plot-radar-chart), as in
// visRadarPhones, but with an axis for each attribute: the phones are folded into a row of each
// attribute by cm.fold, and with {y: {by: "x"}}, cm.polar gives each spoke its own radius, from 0 to
// a round maximum of its attribute, and its own axis along it, of three ticks, with three evenly
// spaced rings. The shapes are smoothed with "catmull-rom-closed", which, unlike "cardinal-closed", keeps
// them within the disc, as the largest value of each attribute is near its edge.
export const visRadarAxes = withSVG(async () => {
  const data = phones.map(({name, values}) => ({
    name,
    ...Object.fromEntries(attributes.map((a, i) => [a, values[i]])),
  }));
  return renderFlow(
    (root) => {
      root
        .data(data)
        .transform(cm.encode, {stroke: "name", fill: "name"})
        .transform(cm.fold, {x: attributes})
        .transform(cm.polar, {
          x: {axis: "outer", grid: true},
          y: {by: "x", nice: true, axis: true, ticks: 3, rings: 3},
          stroke: {legend: true},
        })
        .add(cm.areaRadial, {y1: () => 0, fillOpacity: 0.1, stroke: null, curve: "catmull-rom-closed"})
        .add(cm.lineRadial, {curve: "catmull-rom-closed"})
        .add(cm.circle, {r: 3, stroke: null});
    },
    {width: 640, height: 560},
  );
});
