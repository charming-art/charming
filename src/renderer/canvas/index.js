import {canvas$init} from "./init.js";
import {canvas$node} from "./node.js";
import {canvas$circle} from "./circle.js";
import {canvas$ellipse} from "./ellipse.js";
import {canvas$point} from "./point.js";
import {canvas$rect} from "./rect.js";
import {canvas$line} from "./line.js";
import {canvas$triangle} from "./triangle.js";
import {canvas$translate} from "./translate.js";
import {canvas$path} from "./path.js";
import {canvas$arc} from "./arc.js";
import {canvas$polygon} from "./polygon.js";
import {canvas$text} from "./text.js";
import {canvas$clear} from "./clear.js";
import {canvas$erase} from "./erase.js";
import {canvas$rotate} from "./rotate.js";
import {canvas$save} from "./save.js";
import {canvas$restore} from "./restore.js";
import {canvas$resize} from "./resize.js";
import {canvas$clip} from "./clip.js";

function Canvas() {
  Object.defineProperties(this, {
    _context: {value: null, writable: true},
    _props: {value: {}, writable: true},
  });
}

Object.defineProperties(Canvas.prototype, {
  init: {value: canvas$init},
  node: {value: canvas$node},
  point: {value: canvas$point},
  circle: {value: canvas$circle},
  ellipse: {value: canvas$ellipse},
  rect: {value: canvas$rect},
  line: {value: canvas$line},
  triangle: {value: canvas$triangle},
  path: {value: canvas$path},
  arc: {value: canvas$arc},
  polygon: {value: canvas$polygon},
  text: {value: canvas$text},
  clear: {value: canvas$clear},
  erase: {value: canvas$erase},
  translate: {value: canvas$translate},
  rotate: {value: canvas$rotate},
  save: {value: canvas$save},
  restore: {value: canvas$restore},
  resize: {value: canvas$resize},
  clip: {value: canvas$clip},
});

export function canvas({width, height, dpi = null} = {}) {
  return new Canvas().init({width, height, dpi});
}
