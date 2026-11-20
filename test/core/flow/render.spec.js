import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {probe} from "../../helpers.js";
import {cleanup, settle} from "../../../src/core/flow/step.js";

// A builtin shape that records the values it draws, in the order it draws them, unlike probe's
// composite, which records them as the tree is expanded.
function drawn() {
  const calls = [];
  const shape = Object.assign((renderer, I, value) => calls.push(value), {builtin: true});
  return [shape, calls];
}

test("flow.render() throws an error if no renderer is set", () => {
  assert.throws(() => cm.flow().render(), /No renderer/);
});

test("flow.render() renders the tree and returns the flow", () => {
  const [shape, calls] = probe();
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  root.data([1, 2]).append(shape, {x: (d) => d});
  assert.strictEqual(root.render(), root);
  assert.deepStrictEqual(calls, [{x: [1, 2]}]);
});

test("flow.render() on a child flow renders the whole tree from the root", () => {
  const [a, callsA] = probe();
  const [b, callsB] = probe();
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  root.append(a, {});
  const child = root.data([1]).append(b, {});
  child.render();
  assert.strictEqual(callsA.length, 1);
  assert.strictEqual(callsB.length, 1);
});

test("flow.render() keeps the tree, so rendering again draws it again, until flow.clear()", () => {
  const [shape, calls] = drawn();
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  root.data([1, 2]).append(shape);
  root.render();
  root.render();
  assert.strictEqual(calls.length, 2);
  root.clear();
  root.render();
  assert.strictEqual(calls.length, 2);
});

test("flow.render() starts anew when the flow is built after it's drawn, as for each frame of an animation", () => {
  const [shape, calls] = drawn();
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  root.data([1]).append(shape, {v: (d) => d});
  root.render();
  root.data([2]).append(shape, {v: (d) => d});
  root.render();
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [[1], [2]],
  );
});

test("flow.render() renders children for each index of the parent in order", () => {
  const [shape, calls] = drawn();
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  root
    .data(["a", "b", "c"])
    .transform(cm.bind, {x: (_, i) => i})
    .transform((_, data) => data.map((d) => ({...d, I: [2, 0]})))
    .append(cm.g)
    .append(shape, {v: (d) => d});
  root.render();
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [["c"], ["a"]],
  );
});

test("flow.render() draws each nested group under its own parent row, at any depth", () => {
  const [shape, calls] = probe();
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  const classes = [{sexes: [{n: [1]}, {n: [2, 3]}]}, {sexes: [{n: [4, 5, 6]}, {n: [7]}]}];
  root
    .data(classes)
    .append(cm.g, {x: 0, y: 0})
    .data((d) => d.sexes)
    .append(cm.g, {x: 0, y: 0})
    .data((d) => d.n)
    .append(shape, {v: (d) => d});
  root.render();
  assert.deepStrictEqual(
    calls.flatMap((d) => d.v),
    [1, 2, 3, 4, 5, 6, 7],
  );
});

test("flow.render() draws a nested flow of an array under every parent row", () => {
  const [shape, calls] = drawn();
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  root
    .data([
      [1, 2],
      [3, 4, 5],
    ])
    .append(cm.g, {x: 0, y: 0})
    .data((d) => d)
    .append(cm.g, {x: 0, y: 0})
    .data(["a"])
    .append(shape, {v: (d) => d});
  root.render();
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [["a"], ["a"], ["a"], ["a"], ["a"]],
  );
});

test("flow.render() draws a composite shape once per group, without the children of other groups", () => {
  const [shape, calls] = probe();
  const composite = (flow, value) => flow.data([value.v[0]]).append(shape, {v: (d) => d});
  composite.raw = true;
  const root = cm.flow().renderer(cm.canvas({width: 10, height: 10}));
  root
    .data([
      [1, 2, 3],
      [4, 5],
    ])
    .append(cm.g, {x: 0, y: 0})
    .data((d) => d)
    .transform(cm.bind, {v: (d) => d, x: 0, y: 0})
    .append(composite);
  root.render();
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [[1], [4]],
  );
});

test("the callbacks in the drawn set of a flow's context run after each draw, also of a flow built again", () => {
  const calls = [];
  const flow = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  flow._context.drawn.add(() => calls.push(flow._context.rendered));
  flow.data([1]).append(cm.circle, {x: 10, y: 10, r: 2});
  flow.render();
  flow.data([2]).append(cm.circle, {x: 20, y: 10, r: 2});
  flow.render();
  assert.deepStrictEqual(calls, [true, true]);
});

test("flow.render() draws the shapes a composite makes in the rows of its group at each row, and those of its flow once", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const rows = cm.shape((flow) => {
    flow.append(cm.rect, {x: 0, y: 0, width: 1, height: 1});
    flow.data((i) => [i]).append(cm.circle, {x: 0, y: 0, r: (d) => d + 1});
  });
  root.data([0, 1]).append(rows, {x: (d) => d * 10, y: 5});
  root.render();
  // The rects of its flow, one per row, are drawn once, as they are.
  const rects = Array.from(renderer.node().querySelectorAll("rect"));
  assert.ok(rects.length === 2 && rects.every((rect) => rect.parentNode === renderer.node()));
  assert.deepStrictEqual(
    Array.from(renderer.node().querySelectorAll("circle"), (circle) => [
      circle.getAttribute("r"),
      circle.parentNode.getAttribute("transform"),
    ]),
    [
      ["1", "translate(0,5)"],
      ["2", "translate(10,5)"],
    ],
  );
});

test("flow.render() draws the shapes a composite makes in rows without positions as they are", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const rows = cm.mark((flow) => flow.data((i) => [i]).append(cm.circle, {x: 0, y: 0, r: (d) => d + 1}));
  root.data([0, 1]).append(rows);
  root.render();
  assert.strictEqual(
    renderer.node().innerHTML,
    '<circle cx="0" cy="0" r="1"></circle><circle cx="0" cy="0" r="2"></circle>',
  );
});

// A transform that leaves its flow as it is and calls f as it runs, with the flow.
const calling = (f) => (flow, data) => (f(flow), data);

test("flow.render() builds again what a settle callback changed before drawing it, once", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const r = cm.signal(1);
  root
    .data([0])
    .transform(calling((flow) => settle(flow._context, () => r.value !== 5 && ((r.value = 5), true))))
    .append(cm.circle, {x: 0, y: 0, r: () => r.value});
  root.render();
  assert.strictEqual(renderer.node().querySelector("circle").getAttribute("r"), "5");
  // What settling changed is drawn, so the flow isn't drawn again on the next frame.
  assert.strictEqual(root._context.stale, false);
});

test("flow.render() settles a tree at most three times, and doesn't draw it again on the next frame", () => {
  const root = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  const n = cm.signal(0);
  let calls = 0;
  root
    .data([0])
    .transform(calling((flow) => settle(flow._context, () => (calls++, (n.value += 1), true))))
    .append(cm.circle, {x: 0, y: 0, r: () => n.value});
  root.render();
  assert.strictEqual(calls, 3);
  assert.strictEqual(root._context.stale, false);
});

test("settle(context, fn) outside a step drops fn when the flow is built anew", () => {
  const root = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  let calls = 0;
  settle(root._context, () => (calls++, false));
  root.data([0]).append(cm.circle, {x: 0, y: 0, r: 1});
  root.render();
  root.data([0]).append(cm.circle, {x: 0, y: 0, r: 1});
  root.render();
  assert.strictEqual(calls, 1);
});

test("cleanup(fn) is called before the step that registered it runs again, and when its flow is built anew", () => {
  const root = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  const n = cm.signal(0);
  const log = [];
  const build = () =>
    root
      .data([0])
      .transform(
        calling(() => {
          const k = n.value;
          cleanup(() => log.push(k));
        }),
      )
      .append(cm.circle, {x: 0, y: 0, r: 1});
  build();
  root.render();
  n.value = 1;
  root.render();
  assert.deepStrictEqual(log, [0]);
  build();
  assert.deepStrictEqual(log, [0, 1]);
});

test("cleanup(fn) registered as a composite expands is called when it expands again", () => {
  const root = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  const n = cm.signal(0);
  const log = [];
  const mark = cm.mark((flow) => {
    const k = n.value;
    cleanup(() => log.push(k));
    flow.append(cm.circle, {x: 0, y: 0, r: 1});
  });
  root.append(mark);
  root.render();
  n.value = 1;
  root.render();
  assert.deepStrictEqual(log, [0]);
});

test("settle(context, fn) drops fn with the step that registered it", () => {
  const root = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  const calls = [];
  const build = (name) =>
    root
      .data([0])
      .transform(calling((flow) => settle(flow._context, () => (calls.push(name), false))))
      .append(cm.circle, {x: 0, y: 0, r: 1});
  build("a");
  root.render();
  build("b");
  root.render();
  assert.deepStrictEqual(calls, ["a", "b"]);
});

test("flow.clear() erases what the flow drew on its next render, even with transitions off", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const flow = cm.flow().renderer(renderer);
  flow.data([0]).append(cm.circle, {x: 10, y: 10, r: 4});
  flow.render();
  assert.strictEqual(renderer.node().querySelectorAll("circle").length, 1);
  flow.clear().render();
  assert.strictEqual(renderer.node().querySelectorAll("circle").length, 0);
});
