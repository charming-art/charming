import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// G2's multi-line dual axes (https://g2.antv.antgroup.com/en/examples/general/dual/multi-line/), of
// Seattle's monthly means: the high temperature, the precipitation and the wind, each a line with a
// scale of its own name, branched from the weather and grouped by month together. The temperature
// has its axis on the left, and the precipitation and the wind theirs on the right, stacked outward
// in order, their titles turned along them; each axis is the color of its line. The lines are named
// by their stroke, whose legend is on the right, past the axes stacked there.
export const visDualAxisThree = withSVG(async () => {
  const seattle = await d3.csv("data/seattle-weather.csv", d3.autoType);
  const month = (d) => new Date(Date.UTC(2000, d.date.getUTCMonth()));
  return renderFlow(
    (root) => {
      root
        .data(seattle)
        .branch(
          (flow) =>
            flow.transform(cm.encode, {
              x: month,
              y: {value: "temp_max", scale: "temperature"},
              stroke: () => "Temperature",
            }),
          (flow) =>
            flow.transform(cm.encode, {
              x: month,
              y: {value: "precipitation", scale: "precipitation"},
              stroke: () => "Precipitation",
            }),
          (flow) => flow.transform(cm.encode, {x: month, y: {value: "wind", scale: "wind"}, stroke: () => "Wind"}),
        )
        .transform(cm.groupX, {y: "mean"})
        .transform(cm.plane, {
          x: {label: null, tickFormat: d3.utcFormat("%b")},
          temperature: {label: "Temperature (°C)", color: "tomato"},
          precipitation: {label: "Precipitation (in)", axis: "right", color: "steelblue"},
          wind: {label: "Wind (m/s)", axis: "right", color: "seagreen"},
          stroke: {
            legend: "right",
            domain: ["Temperature", "Precipitation", "Wind"],
            range: ["tomato", "steelblue", "seagreen"],
          },
        })
        .add(cm.lineY, {strokeWidth: 2});
    },
    {width: 640, height: 400},
  );
});
