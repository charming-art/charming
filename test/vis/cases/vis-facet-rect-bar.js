import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";
import {calendar, cells, days} from "./calendar.js";

// G2's rect-bar facet (https://g2.antv.antgroup.com/en/examples/composition/facet/rect-bar/): a
// calendar of June 2022 whose cells are bar charts of three activities. Each cell is a chart nested
// in the bands of days and weeks. With neither a width nor a height, and width "auto", the chart is
// as wide as its cells ask, 20px per activity in each of the seven days, and as tall as they ask, 7
// rows of 20px for each week, plus the room of their axes.
export const visFacetRectBar = withSVG(async () => {
  return renderFlow((root) => {
    root
      .data(cells(calendar()))
      .transform(cm.encode, {x: "day", y: "week"})
      .transform(cm.spreadX, {domain: days})
      .transform(cm.spreadY)
      .transform(cm.plane, {width: "auto", x: {tickSize: 0}, y: {tickSize: 0, tickPadding: 8}})
      .append(cm.g)
      .data((cell) => cell.rows)
      .transform(cm.encode, {x: "activity", y: "value", fill: "activity"})
      .transform(cm.spreadX)
      .transform(cm.plane, {x: {axis: "bottom"}, y: {axis: "left"}})
      .add(cm.rect);
  }, {});
});
