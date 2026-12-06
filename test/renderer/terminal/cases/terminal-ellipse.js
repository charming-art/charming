import * as cm from "../../../../src/index.js";
import {renderTerminal} from "../../../helpers.js";

export function terminalEllipse() {
  return renderTerminal(
    (root) => {
      root.append(cm.clear, {fill: "#000"});
      root.append(cm.ellipse, {x: 10, y: 6, rx: 8, ry: 4, fill: "cell(#, orange)"});
      root.append(cm.ellipse, {x: 30, y: 6, rx: 8, ry: 4, stroke: "steelblue"});
    },
    {cols: 40, rows: 12},
  );
}
