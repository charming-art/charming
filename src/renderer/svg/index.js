import {svg$init} from "./init.js";
import {svg$node} from "./node.js";
import {svg$circle} from "./circle.js";
import {svg$ellipse} from "./ellipse.js";
import {svg$point} from "./point.js";
import {svg$rect} from "./rect.js";
import {svg$line} from "./line.js";
import {svg$triangle} from "./triangle.js";
import {svg$translate} from "./translate.js";
import {svg$path} from "./path.js";
import {svg$arc} from "./arc.js";
import {svg$polygon} from "./polygon.js";
import {svg$text} from "./text.js";
import {svg$clear} from "./clear.js";
import {svg$erase} from "./erase.js";
import {svg$render} from "./render.js";
import {svg$rotate} from "./rotate.js";
import {svg$save} from "./save.js";
import {svg$restore} from "./restore.js";
import {svg$resize} from "./resize.js";
import {svg$clip} from "./clip.js";
import {svg$begin, svg$end} from "./shape.js";

function SVG() {
  Object.defineProperties(this, {
    _node: {value: null, writable: true},
    _group: {value: null, writable: true},
    _stack: {value: null, writable: true},
    _cursors: {value: null, writable: true},
    _props: {value: {}, writable: true},
    _clips: {value: new Map(), writable: true},
    _clipPrefix: {value: null, writable: true},
    // The elements drawn by each shape, by its path, in this frame and in the last, the shape
    // being drawn, and the elements reused or created in this frame.
    _shapes: {value: new Map(), writable: true},
    _shapesBefore: {value: null, writable: true},
    _shape: {value: null, writable: true},
    _used: {value: null, writable: true},
  });
}

Object.defineProperties(SVG.prototype, {
  init: {value: svg$init},
  node: {value: svg$node},
  point: {value: svg$point},
  circle: {value: svg$circle},
  ellipse: {value: svg$ellipse},
  rect: {value: svg$rect},
  line: {value: svg$line},
  triangle: {value: svg$triangle},
  path: {value: svg$path},
  arc: {value: svg$arc},
  polygon: {value: svg$polygon},
  text: {value: svg$text},
  clear: {value: svg$clear},
  erase: {value: svg$erase},
  render: {value: svg$render},
  translate: {value: svg$translate},
  rotate: {value: svg$rotate},
  save: {value: svg$save},
  restore: {value: svg$restore},
  resize: {value: svg$resize},
  clip: {value: svg$clip},
  begin: {value: svg$begin},
  end: {value: svg$end},
});

export function svg({width, height} = {}) {
  return new SVG().init({width, height});
}
