import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// G2's basic cell example (https://g2.antv.antgroup.com/en/examples/general/cell/cell-basic/):
// bands for both x and y, with groups named A to I.
export const visCell = withSVG(async () => {
  const cells = await d3.csv("data/cells.csv", d3.autoType);
  return renderFlow((root) => {
    root
      .data(cells)
      .transform(cm.encode, {x: "column", y: "row", fill: "group"})
      .transform(cm.spreadX)
      .transform(cm.spreadY)
      .transform(cm.plane, {height: 640})
      .add(cm.rect);
  }, {});
});
