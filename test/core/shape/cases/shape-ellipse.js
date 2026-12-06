import * as cm from "../../../../src/index.js";
import {renderFlow} from "../../../helpers.js";

export function shapeEllipse() {
  return renderFlow((root) => {
    root.append(cm.ellipse, {x: 100, y: 60, rx: 80, ry: 30, fill: "steelblue"});
    root.append(cm.ellipse, {
      x: 100,
      y: 150,
      rx: 30,
      ry: 40,
      fill: "none",
      stroke: "orange",
      strokeWidth: 4,
    });
  });
}
