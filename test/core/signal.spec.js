import assert from "node:assert";
import {afterEach, beforeEach, test, vi} from "vitest";
import "../install-canvas-mock.js";
import * as cm from "../../src/index.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// A builtin shape that records the values it draws.
function drawn() {
  const calls = [];
  const shape = Object.assign((renderer, I, value) => calls.push(value), {builtin: true});
  return [shape, calls];
}

const root = () => cm.flow().renderer(cm.svg({width: 100, height: 100}));

test("cm.signal(value) holds a value, and setting the same value changes nothing", () => {
  const n = cm.signal(1);
  assert.strictEqual(n.value, 1);
  n.value = 2;
  assert.strictEqual(n.value, 2);
  const flow = root();
  let runs = 0;
  flow.data(() => (runs++, [n.value])).append(drawn()[0]);
  flow.render();
  n.value = 2;
  flow.render();
  assert.strictEqual(runs, 1);
});

test("a signal's change runs again the steps that read it and what needed them, and no others", () => {
  const n = cm.signal(2);
  const [shape, calls] = drawn();
  let reads = 0;
  let others = 0;
  const flow = root();
  flow
    .data(() => (reads++, Array.from({length: n.value}, (_, i) => i)))
    .transform(cm.bind, {x: (d) => d * 10})
    .append(shape);
  flow.data([0]).transform((_, data) => (others++, data));
  flow.render();
  n.value = 3;
  flow.render();
  assert.deepStrictEqual(
    calls.map((d) => d.x),
    [
      [0, 10],
      [0, 10, 20],
    ],
  );
  assert.deepStrictEqual([reads, others], [2, 1]);
});

test("a step that no longer reads a signal doesn't run again when it changes", () => {
  const on = cm.signal(true);
  const n = cm.signal(1);
  let runs = 0;
  const flow = root();
  flow.data(() => (runs++, on.value ? [n.value] : [0])).append(drawn()[0]);
  flow.render();
  on.value = false;
  flow.render();
  n.value = 2;
  flow.render();
  assert.strictEqual(runs, 2);
});

test("a signal's changes draw the flow again on the next frame, once", () => {
  const n = cm.signal(1);
  const [shape, calls] = drawn();
  const flow = root();
  flow.data(() => [n.value]).append(shape, {v: (d) => d});
  flow.render();
  n.value = 2;
  n.value = 3;
  assert.strictEqual(calls.length, 1);
  vi.advanceTimersByTime(20);
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [[1], [3]],
  );
  vi.advanceTimersByTime(20);
  assert.strictEqual(calls.length, 2);
});

test("a flow built anew drops the steps it had, which no longer read their signals", () => {
  const n = cm.signal(1);
  const [shape, calls] = drawn();
  const flow = root();
  flow.data(() => [n.value]).append(shape);
  flow.render();
  flow.data([0]).append(shape);
  flow.render();
  assert.strictEqual(n._readers.size, 0);
  n.value = 2;
  vi.advanceTimersByTime(20);
  assert.strictEqual(calls.length, 2);
});

test("a composite shape that reads a signal is expanded again when it changes", () => {
  const label = cm.signal("a");
  const [shape, calls] = drawn();
  const composite = (flow) => flow.data([label.value]).append(shape, {v: (d) => d});
  const flow = root();
  flow.data([0]).append(composite);
  flow.render();
  label.value = "b";
  vi.advanceTimersByTime(20);
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [["a"], ["b"]],
  );
});

test("a chart whose data reads a signal draws its new marks and axes when it changes", () => {
  const n = cm.signal(3);
  const renderer = cm.svg({width: 200, height: 200});
  const flow = cm.flow().renderer(renderer);
  flow
    .data(() => Array.from({length: n.value}, (_, i) => ({i})))
    .transform(cm.encode, {x: "i", y: "i"})
    .transform(cm.plane)
    .add(cm.circle, {r: 2});
  flow.render();
  assert.strictEqual(renderer.node().querySelectorAll("circle").length, 3);
  n.value = 5;
  vi.advanceTimersByTime(20);
  assert.strictEqual(renderer.node().querySelectorAll("circle").length, 5);
  // The axis follows the new domain, from 0 to 4.
  const labels = Array.from(renderer.node().querySelectorAll("text"), (t) => t.textContent);
  assert.ok(labels.includes("4"));
});

test("a flow drawn again for a signal that throws keeps its tree, and draws once the signal is fixed", () => {
  const n = cm.signal(1);
  const [shape, calls] = drawn();
  const flow = root();
  flow
    .data(() => {
      if (n.value < 0) throw new Error("negative");
      return [n.value];
    })
    .append(shape, {v: (d) => d});
  flow.render();
  n.value = -1;
  assert.throws(() => vi.advanceTimersByTime(20), /negative/);
  n.value = 2;
  vi.advanceTimersByTime(20);
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [[1], [2]],
  );
});

test("a shape that reads a signal as it draws draws again when it changes", () => {
  const color = cm.signal("red");
  const fills = [];
  const shape = Object.assign(() => fills.push(color.value), {builtin: true});
  const flow = root();
  flow.data([0]).append(shape);
  flow.render();
  color.value = "blue";
  vi.advanceTimersByTime(20);
  assert.deepStrictEqual(fills, ["red", "blue"]);
});

test("a flow drawn again places the rows of nested groups whose lengths changed under their parents", () => {
  const classes = cm.signal([{sexes: [{n: [1]}, {n: [2, 3]}]}, {sexes: [{n: [4]}]}]);
  const [shape, calls] = drawn();
  const flow = root();
  flow
    .data(() => classes.value)
    .append(cm.g, {x: 0, y: 0})
    .data((d) => d.sexes)
    .append(cm.g, {x: 0, y: 0})
    .data((d) => d.n)
    .append(shape, {v: (d) => d});
  flow.render();
  classes.value = [{sexes: [{n: [1]}]}, {sexes: [{n: [8, 9]}, {n: [7]}]}];
  calls.length = 0;
  vi.advanceTimersByTime(20);
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [[1], [8, 9], [7]],
  );
});

test("a signal set as the flow is drawn draws it again on the next frame", () => {
  const n = cm.signal(0);
  const seen = [];
  const shape = Object.assign(
    () => {
      if (n.value === 0) n.value = 1;
    },
    {builtin: true},
  );
  const flow = root();
  flow.data(() => (seen.push(n.value), [0])).append(shape);
  flow.render();
  vi.advanceTimersByTime(20);
  assert.deepStrictEqual(seen, [0, 1]);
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

test("a step that throws before it reads the signal that woke it still wakes when it changes", () => {
  const n = cm.signal(1);
  let bad = false;
  const [shape, calls] = drawn();
  const flow = root();
  flow
    .data(() => {
      if (bad) throw new Error("bad");
      return [n.value];
    })
    .append(shape, {v: (d) => d});
  flow.render();
  bad = true;
  n.value = 2;
  assert.throws(() => vi.advanceTimersByTime(20), /bad/);
  bad = false;
  n.value = 3;
  vi.advanceTimersByTime(20);
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [[1], [3]],
  );
});

test("a signal read by the filter of a shape draws the rows that pass it again when it changes", () => {
  const rows = [];
  const shape = Object.assign((renderer, I) => rows.push(I), {builtin: true});
  const min = cm.signal(1);
  const flow = root();
  flow.data([1, 2, 3]).append(shape, {filter: (d) => d >= min.value});
  flow.render();
  min.value = 3;
  vi.runAllTimers();
  assert.deepStrictEqual(rows, [[0, 1, 2], [2]]);
});

test("a composite is expanded again only if its rows or what it read changed, not when another shape's signal does", () => {
  const counts = {a: 0, b: 0};
  const other = cm.signal(1);
  const read = cm.signal(1);
  const rows = cm.signal([1, 2]);
  const builtin = Object.assign(() => {}, {builtin: true});
  const flow = root();
  // A composite that reads nothing, one that reads a signal as it's expanded, and a shape of rows
  // reading another signal.
  flow.data([0]).append((flow) => (counts.a++, flow.data([0]).append(builtin)));
  flow.data([0]).append((flow) => (counts.b++, read.value, flow.data([0]).append(builtin)));
  flow.data(() => rows.value).append(builtin, {x: () => other.value});
  flow.render();
  assert.deepStrictEqual(counts, {a: 1, b: 1});
  other.value = 2;
  vi.runAllTimers();
  assert.deepStrictEqual(counts, {a: 1, b: 1});
  read.value = 2;
  vi.runAllTimers();
  assert.deepStrictEqual(counts, {a: 1, b: 2});
});

test("a composite whose rows change is expanded again", () => {
  let count = 0;
  const n = cm.signal(1);
  const builtin = Object.assign(() => {}, {builtin: true});
  const flow = root();
  flow.data(() => [n.value]).append((flow) => (count++, flow.data([0]).append(builtin)));
  flow.render();
  n.value = 2;
  vi.runAllTimers();
  assert.strictEqual(count, 2);
});

test("a composite whose expansion threw, as what it read changed, is expanded again on the next render", () => {
  let count = 0;
  let fail = false;
  const read = cm.signal(1);
  const builtin = Object.assign(() => {}, {builtin: true});
  const flow = root();
  flow.data([0]).append((flow) => {
    count++;
    read.value;
    if (fail) throw new Error("expansion failed");
    flow.data([0]).append(builtin);
  });
  flow.render();
  fail = true;
  read.value = 2;
  assert.throws(() => vi.runAllTimers(), /expansion failed/);
  fail = false;
  flow.render();
  assert.strictEqual(count, 3);
});

test("the composites made by a composite expanded again, and a flow cleared, no longer read their signals", () => {
  const rows = cm.signal([1]);
  const inner = cm.signal(1);
  const builtin = Object.assign(() => {}, {builtin: true});
  const flow = root();
  const innerComposite = (flow) => (inner.value, flow.data([0]).append(builtin));
  flow.data(() => rows.value).append((flow) => flow.data([0]).append(innerComposite));
  flow.render();
  for (const n of [2, 3, 4]) {
    rows.value = [n];
    vi.runAllTimers();
  }
  assert.strictEqual(inner._readers.size, 1);
  flow.clear();
  assert.strictEqual(inner._readers.size, 0);
});
