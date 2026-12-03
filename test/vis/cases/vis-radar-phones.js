import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// Plot's radar chart (https://observablehq.com/@observablehq/plot-radar-chart), of Nadieh Bremer's
// data of what people value in a phone: the attributes are categories of the angle, at points, so
// they're spread around the circle and the shapes between them are straight, here curved on the
// screen with "cardinal-closed". The radius is linear, from 0 to 0.5, with rings at its ticks.
export const attributes = [
  "Battery Life",
  "Brand",
  "Contract Cost",
  "Design And Quality",
  "Have Internet Connectivity",
  "Large Screen",
  "Price Of Device",
  "To Be A Smartphone",
];

export const phones = [
  {name: "iPhone", values: [0.22, 0.28, 0.29, 0.17, 0.22, 0.02, 0.21, 0.5]},
  {name: "Samsung", values: [0.27, 0.16, 0.35, 0.13, 0.2, 0.13, 0.35, 0.38]},
  {name: "Nokia Smartphone", values: [0.26, 0.1, 0.3, 0.14, 0.22, 0.04, 0.41, 0.3]},
];

export const visRadarPhones = withSVG(async () => {
  const data = phones.flatMap(({name, values}) => values.map((value, i) => ({name, key: attributes[i], value})));
  return renderFlow(
    (root) => {
      root
        .data(data)
        .transform(cm.encode, {x: "key", y: "value", stroke: "name", fill: "name"})
        .transform(cm.polar, {
          x: {axis: "outer", grid: true},
          y: {type: "linear", domain: [0, 0.5], axis: true, grid: true},
          stroke: {legend: true},
        })
        .add(cm.areaRadial, {y1: () => 0, fillOpacity: 0.1, stroke: null, curve: "cardinal-closed"})
        .add(cm.lineRadial, {curve: "cardinal-closed"})
        .add(cm.circle, {r: 3, stroke: null});
    },
    {width: 640, height: 560},
  );
});
