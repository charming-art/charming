import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// The parallel coordinates of visParallelPenguins with horizontal axes: cm.fold makes the measures
// categories of y, and with {x: {by: "y"}}, cm.plane gives each its own scale and axis along x.
export const visParallelHorizontal = withSVG(async () => {
  const penguins = (await d3.csv("data/penguins.csv", d3.autoType)).filter((d) => Number.isFinite(d.body_mass_g));
  const measures = ["culmen_length_mm", "culmen_depth_mm", "flipper_length_mm", "body_mass_g"];
  return renderFlow(
    (root) => {
      root
        .data(penguins)
        .transform(cm.encode, {stroke: "species"})
        .transform(cm.fold, {y: measures})
        .transform(cm.plane, {x: {by: "y"}, stroke: {legend: true}})
        .add(cm.lineX, {strokeOpacity: 0.3});
    },
    {width: 640, height: 400},
  );
});
