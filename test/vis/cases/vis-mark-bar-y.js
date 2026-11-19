import * as d3 from "d3";
import {renderFlow, withSVG} from "../../helpers.js";
import * as cm from "../../../src/index.js";
import {barY} from "./bar-y.js";

// The letter frequency columns drawn by barY, a chart as a mark, with what's appended to it added to
// its chart: a rule at the mean frequency, in its scales, and a label on the first column.
export const visMarkBarY = withSVG(async () => {
  const alphabet = await d3.csv("data/alphabet.csv", d3.autoType);
  return renderFlow(
    (root) => {
      root
        .append(barY, {data: alphabet, encode: {x: "letter", y: "frequency"}, plane: {y: {tickFormat: "%"}}})
        .add(cm.annotate(cm.link), {y: d3.mean(alphabet, (d) => d.frequency), stroke: "red"})
        .add(cm.annotate(cm.text), {x: "E", y: 0.127, text: "E", textAlign: "center", textBaseline: "bottom"});
    },
    {width: 640, height: 400},
  );
});
