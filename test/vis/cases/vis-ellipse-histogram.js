import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// The stacked histogram of the weights of Olympic athletes, with an ellipse for each bar: an
// ellipse fills the box of its bin and count, as a rect does.
export const visEllipseHistogram = withSVG(async () => {
  const athletes = await d3.csv("data/athletes.csv", d3.autoType);
  return renderFlow(
    (root) => {
      root
        .data(athletes)
        .transform(cm.encode, {x: "weight", fill: "sex"})
        .transform(cm.binX, {y: "count"})
        .transform(cm.stackY)
        .transform(cm.plane, {y: {grid: true}})
        .add(cm.ellipse)
        .add(cm.annotate(cm.link), {y: 0});
    },
    {width: 640, height: 400},
  );
});
