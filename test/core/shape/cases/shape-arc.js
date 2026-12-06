import * as cm from "../../../../src/index.js";
import {renderFlow} from "../../../helpers.js";

export function shapeArc() {
  return renderFlow((root) => {
    // A half circle above its center, a quarter ring, and a ring with rounded corners.
    root.append(cm.arc, {x: 60, y: 80, r: 50, startAngle: -Math.PI / 2, endAngle: Math.PI / 2, fill: "black"});
    root.append(cm.arc, {
      x: 140,
      y: 80,
      r: 50,
      innerRadius: 25,
      startAngle: 0,
      endAngle: Math.PI / 2,
      fill: "steelblue",
    });
    root.append(cm.arc, {
      x: 100,
      y: 150,
      r: 40,
      innerRadius: 30,
      startAngle: 0,
      endAngle: 1.5 * Math.PI,
      cornerRadius: 5,
      fill: "none",
      stroke: "orange",
    });
  });
}
