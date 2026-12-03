import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// A polar bubble chart of Seattle's weather: each day is a circle at its date in the year, as an
// angle, and its high temperature, as a radius, sized by its precipitation and colored by its
// weather. cm.circle draws in cm.polar at the points of its rows, as cm.polar projects them.
export const visPolarBubble = withSVG(async () => {
  const days = await d3.csv("data/seattle-weather.csv", d3.autoType);
  // The date in a leap year, so that every day of every year has a place.
  const inYear = (date) => new Date(Date.UTC(2000, date.getUTCMonth(), date.getUTCDate()));
  return renderFlow(
    (root) => {
      root
        .data(days)
        .transform(cm.encode, {x: (d) => inYear(d.date), y: "temp_max", r: "precipitation", fill: "weather"})
        .transform(cm.polar, {
          innerRadius: 0.2,
          x: {axis: "outer", tickFormat: "%b"},
          y: {type: "linear", axis: true},
          r: {range: [1, 8]},
          fill: {legend: true},
        })
        .add(cm.circle, {fillOpacity: 0.6, stroke: "white", strokeWidth: 0.5});
    },
    {width: 640, height: 640},
  );
});
