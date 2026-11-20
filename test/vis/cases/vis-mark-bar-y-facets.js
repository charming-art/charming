import * as d3 from "d3";
import {renderFlow, withSVG} from "../../helpers.js";
import * as cm from "../../../src/index.js";
import {barY} from "./bar-y.js";

// Small multiples of barY, a chart as a mark: a chart of the sales of each market by segment, in
// the cell of the market, with axes along the edges of the grid, like facets.
export const visMarkBarYFacets = withSVG(async () => {
  const sales = await d3.csv("data/sales.csv", d3.autoType);
  const markets = d3.groups(sales, (d) => d.market).map(([market, rows]) => ({market, rows}));
  return renderFlow(
    (root) => {
      root
        .data(markets)
        .transform(cm.encode, {x: "market"})
        .transform(cm.spreadX)
        .transform(cm.plane, {width: "auto", x: {tickSize: 0}})
        .append(barY, {
          data: (d) => d.rows,
          encode: {x: "segment", y: "value", fill: "segment"},
          plane: {x: {axis: null}, y: {axis: "left"}, fill: {legend: true}},
        });
    },
    {width: 800, height: 300},
  );
});
