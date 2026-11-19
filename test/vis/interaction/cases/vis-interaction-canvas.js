import * as cm from "../../../../src/index.js";
import {multiLine} from "./vis-interaction-multi-line.js";

// The multi-line chart with a shared tip, on a canvas: the pointer is read over the canvas, and the
// chart is drawn again as the selection changes.
export async function visInteractionCanvas() {
  return multiLine(cm.canvas({width: 640, height: 400}));
}
