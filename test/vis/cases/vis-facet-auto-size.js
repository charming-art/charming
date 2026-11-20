import * as cm from "../../../src/index.js";
import {calendar, cells, days} from "./calendar.js";

// The calendar of bar charts of visFacetRectBar, with neither a height nor a width: with width
// "auto", the chart is as wide as its cells ask, 20px per activity in each of the seven days, and
// as tall as they ask, 7 rows of 20px for each week, plus the room of their axes.
export function visFacetAutoSize() {
  const renderer = cm.svg();
  const root = cm.flow().renderer(renderer);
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
  root.render();
  return renderer.node();
}
