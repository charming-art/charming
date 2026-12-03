import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";

function chart() {
  const renderer = cm.svg({width: 100, height: 100});
  return [cm.flow().renderer(renderer), renderer];
}

const markup = (renderer) => renderer.node().innerHTML;

test("cm.primitive(draw) draws the rows of a group with the renderer, from their values", () => {
  const [root, renderer] = chart();
  const calls = [];
  const dot = cm.primitive((renderer, I, value, options, group) => {
    calls.push([I, group]);
    for (const i of I) renderer.circle({x: value.x[i], y: 0, r: value.r[i]});
  });
  root.data([{x: 1}, {x: 2}]).append(dot, {x: (d) => d.x, r: 3});
  root.render();
  assert.strictEqual(markup(renderer), '<circle cx="1" cy="0" r="3"></circle><circle cx="2" cy="0" r="3"></circle>');
  assert.deepStrictEqual(calls, [
    [
      [0, 1],
      [{x: 1}, {x: 2}],
    ],
  ]);
});

test("cm.primitive(draw, {defined}) doesn't draw the rows whose channels named by defined are missing", () => {
  const [root] = chart();
  const calls = [];
  const dot = cm.primitive((renderer, I) => calls.push(I), {defined: ["x", "r"]});
  root.data([1, null, 3, NaN]).append(dot, {x: (d) => d, y: null});
  root.render();
  assert.deepStrictEqual(calls, [[0, 2]]);
});

test("cm.primitive(draw, {defined, prepare}) checks the channels prepare makes", () => {
  const [root] = chart();
  const calls = [];
  const prepare = (value) => ({...value, width: value.x.map((x, i) => value.x1[i] - x)});
  const bar = cm.primitive((renderer, I) => calls.push(I), {defined: ["width"], prepare});
  root.data([[0, 10], [0]]).append(bar, {x: (d) => d[0], x1: (d) => d[1], width: null});
  root.render();
  assert.deepStrictEqual(calls, [[0]]);
});

test("cm.primitive(draw, {defined}) doesn't draw what's appended under a row it doesn't draw", () => {
  const [root, renderer] = chart();
  root
    .data([10, null])
    .append(cm.g, {x: (d) => d, y: 0})
    .append(cm.circle, {x: 0, y: 0, r: 2});
  root.render();
  assert.strictEqual(markup(renderer), '<g transform="translate(10,0)"><circle cx="0" cy="0" r="2"></circle></g>');
});

test("cm.shape(render) receives the values of the rows, computed from its options, and appends shapes", () => {
  const [root, renderer] = chart();
  const ring = cm.shape((flow, value) => {
    flow.append(cm.circle, {x: (i) => value.x[i], y: 0, r: (i) => value.r[i], fill: "none", stroke: "black"});
    flow.append(cm.circle, {x: (i) => value.x[i], y: 0, r: (i) => value.r[i] / 2, fill: "none", stroke: "black"});
  });
  root.data([{x: 10, size: 4}]).append(ring, {x: (d) => d.x, r: (d) => d.size});
  root.render();
  assert.strictEqual(
    markup(renderer),
    '<circle cx="10" cy="0" r="4" fill="none" stroke="black"></circle><circle cx="10" cy="0" r="2" fill="none" stroke="black"></circle>',
  );
});

test("cm.mark(render) receives its options as they are, with the rows of its group", () => {
  const [root] = chart();
  const received = [];
  const data = [1, 2];
  const accessor = (d) => d;
  const mark = cm.mark((flow, value, {options, group}) => received.push([options, group]));
  root.data(["a", "b"]).append(mark, {data, x: accessor, y: "field"});
  root.render();
  assert.strictEqual(received.length, 1);
  const [[options, group]] = received;
  assert.strictEqual(options.data, data);
  assert.strictEqual(options.x, accessor);
  assert.strictEqual(options.y, "field");
  assert.deepStrictEqual(group, ["a", "b"]);
});

test("cm.shape(render, {overlay: true}) and cm.mark(render, {overlay: true}) are drawn over what the flow draws", () => {
  for (const define of [cm.shape, cm.mark]) {
    const [root, renderer] = chart();
    const over = define((flow) => flow.append(cm.rect, {x: 0, y: 0, width: 1, height: 1}), {overlay: true});
    root.data([0]).append(over);
    root.data([0]).append(cm.circle, {x: 0, y: 0, r: 1});
    root.render();
    assert.deepStrictEqual(
      Array.from(renderer.node().querySelectorAll("circle, rect"), (node) => node.localName),
      ["circle", "rect"],
    );
  }
});

test("cm.primitive, cm.shape and cm.mark don't change the function given", () => {
  const f = () => {};
  for (const define of [cm.primitive, cm.shape, cm.mark]) assert.notStrictEqual(define(f), f);
  assert.deepStrictEqual(Object.keys(f), []);
});

test("a function appended as it is is drawn as a cm.shape", () => {
  const [root, renderer] = chart();
  const [a, b] = chart();
  const render = (flow, value) => flow.append(cm.circle, {x: (i) => value.x[i], y: 0, r: 1});
  root.data([1, 2]).append(render, {x: (d) => d});
  a.data([1, 2]).append(cm.shape(render), {x: (d) => d});
  root.render();
  a.render();
  assert.strictEqual(markup(renderer), markup(b));
});
