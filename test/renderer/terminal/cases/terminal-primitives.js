import * as cm from "../../../../src/index.js";
import {renderTerminal} from "../../../helpers.js";

// A rect clipped to the columns before 38.
const clipped = cm.primitive((renderer) => {
  renderer.save();
  renderer.clip({x: 0, y: 0, width: 38, height: 21});
  renderer.rect({x: 36, y: 12, width: 6, height: 6, fill: "cell(#)"});
  renderer.restore();
});

// The shapes the terminal draws as polygons, in cells: filled with a cell, outlined with a color,
// whose characters follow the outline, and clipped.
export function terminalPrimitives() {
  return renderTerminal(
    (root) => {
      root.append(cm.circle, {x: 5, y: 5, r: 4, fill: "cell(o)"});
      root.append(cm.circle, {x: 16, y: 5, r: 4, stroke: "white"});
      root.append(cm.triangle, {x: 22, y: 9, x1: 30, y1: 9, x2: 26, y2: 1, fill: "cell(^)"});
      root.append(cm.polygon, {x: () => [33, 40, 40, 37, 37, 33], y: () => [1, 1, 9, 9, 5, 5], fill: "cell(%)"});
      root.append(cm.path, {d: "M2,12 L12,12 L7,19 Z", stroke: "white"});
      root.append(cm.path, {d: "M14,19 Q19,9 24,19", stroke: "white"});
      root.append(cm.path, {d: "M31,12 A4,4 0 1 1 27,16 L31,16 Z", fill: "cell(@)"});
      root.append(clipped);
    },
    {cols: 42, rows: 21},
  );
}
