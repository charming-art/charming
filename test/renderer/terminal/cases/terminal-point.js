import * as cm from "../../../../src/index.js";
import {renderTerminal} from "../../../helpers.js";

export function terminalPoint() {
  return renderTerminal(
    (root) => {
      root.append(cm.clear, {fill: "#000"});
      root.append(cm.point, {x: 3, y: 1, stroke: "cell(@)"});
      root
        .data([0, 1, 2, 3])
        .append(cm.point, {x: (d) => d * 2, y: 3, stroke: (d) => (d % 2 ? "cell(*, orange)" : "cell(*, steelblue)")});
    },
    {cols: 8, rows: 5},
  );
}
