import * as d3 from "d3";
import {renderFlow, withSVG} from "../../helpers.js";
import * as cm from "../../../src/index.js";

// A dot with a label above it, as a shape made of shapes: drawn for each row of a chart, in its
// scales, and once in data units through cm.annotate, for the mean, across the middle of x.
const label = cm.shape((flow, value) => {
  const fill = (i) => value.fill?.[i] ?? "currentColor";
  flow.append(cm.circle, {x: (i) => value.x[i], y: (i) => value.y[i], r: 3, fill});
  flow.append(cm.text, {
    x: (i) => value.x[i],
    y: (i) => value.y[i] - 6,
    text: (i) => value.text[i],
    fill,
    fontSize: 10,
    textAlign: "center",
    textBaseline: "bottom",
  });
});

export const visShapeLabel = withSVG(async () => {
  const alphabet = (await d3.csv("data/alphabet.csv", d3.autoType)).slice(0, 10);
  const percent = d3.format(".1%");
  return renderFlow(
    (root) => {
      root
        .data(alphabet)
        .transform(cm.encode, {x: "letter", y: "frequency"})
        .transform(cm.plane, {y: {domain: [0, 0.14], tickFormat: "%", grid: true}})
        .add(label, {text: (d) => percent(d.datum.frequency)})
        .add(cm.annotate(label), {
          y: d3.mean(alphabet, (d) => d.frequency),
          text: `mean ${percent(d3.mean(alphabet, (d) => d.frequency))}`,
          fill: "red",
        });
    },
    {width: 640, height: 400},
  );
});
