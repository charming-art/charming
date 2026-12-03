import assert from "node:assert";
import {test} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {probe} from "../../helpers.js";

function render(build) {
  const root = cm.flow().renderer(cm.canvas({width: 100, height: 100, dpi: 1}));
  build(root);
  root.render();
}

test("flow.append(shape, options) evaluates constant options for each datum", () => {
  const [shape, calls] = probe();
  render((root) => root.data([1, 2, 3]).append(shape, {fill: "red"}));
  assert.deepStrictEqual(calls[0].fill, ["red", "red", "red"]);
});

test("flow.append(shape, options) evaluates function options with the datum and index", () => {
  const [shape, calls] = probe();
  render((root) => root.data([1, 2, 3]).append(shape, {x: (d, i) => d * 10 + i}));
  assert.deepStrictEqual(calls[0].x, [10, 21, 32]);
});

test("flow.append(shape, options) looks up array options by index", () => {
  const [shape, calls] = probe();
  render((root) => root.data(["a", "b"]).append(shape, {y: [5, 6]}));
  assert.deepStrictEqual(calls[0].y, [5, 6]);
});

test("flow.append(shape, options) looks up array options by position, even for numeric data", () => {
  const [shape, calls] = probe();
  render((root) => root.data([5, 0, 6]).append(shape, {y: ["a", "b", "c"]}));
  assert.deepStrictEqual(calls[0].y, ["a", "b", "c"]);
});

test("flow.append(shape, options) looks up array options by the indices of the rows of a composite shape", () => {
  const [child, calls] = probe();
  const shape = cm.shape((flow, value) => {
    flow.append(child, {r: value.r});
    flow.append(cm.g).append(child, {r: value.r});
  });
  render((root) => root.data([1, 2, 3]).append(shape, {r: (d) => d * 10, filter: (d) => d !== 2}));
  assert.deepStrictEqual(calls[0].r, [10, 30]);
  assert.deepStrictEqual(
    calls.slice(1).map((d) => d.r),
    [[10], [30]],
  );
});

// A composite of the rows [1, 2, 3] with r = d * 10 and the row 2 filtered out, whose shapes read
// value.r in the flow that build makes of the composite's flow.
function composite(build) {
  const [child, calls] = probe();
  const shape = cm.shape((flow, value) => build(flow, value).append(child, {r: value.r}));
  render((root) => root.data([1, 2, 3]).append(shape, {r: (d) => d * 10, filter: (d) => d !== 2}));
  return calls.map((d) => d.r);
}

test("flow.append(shape, options) looks up array options by index in a composite, after channels are bound", () => {
  assert.deepStrictEqual(
    composite((flow) => flow.transform(cm.bind, {x: (i) => i})),
    [[10, 30]],
  );
});

test("flow.append(shape, options) looks up array options by position in a composite, after new rows", () => {
  const regroup = (flow, data) => data.map((context) => ({...context, group: ["a", "b"], I: [0, 1]}));
  assert.deepStrictEqual(
    composite((flow) => flow.transform(cm.bind, {x: 0}).transform(regroup)),
    [[10, 20]],
  );
});

test("flow.append(shape, options) looks up array options by index under a mark without an outlet in a composite", () => {
  const empty = cm.mark(() => {});
  assert.deepStrictEqual(
    composite((flow) => flow.append(empty)),
    [[10], [30]],
  );
});

test("flow.append(shape, options) returns a new flow whose appended shapes are drawn once per datum", () => {
  const [child, calls] = probe();
  render((root) =>
    root
      .data([1, 2])
      .append(cm.g, {})
      .append(child, {v: (d) => d}),
  );
  assert.deepStrictEqual(
    calls.map((d) => d.v),
    [[1], [2]],
  );
});

test("flow.append(shape, options) accepts null options", () => {
  const [shape, calls] = probe();
  render((root) => root.data([1, 2]).append(shape, {fill: null}));
  assert.deepStrictEqual(calls[0].fill, [null, null]);
});

test("flow.append(shape) works without options", () => {
  const [shape, calls] = probe();
  render((root) => root.data([1, 2]).append(shape));
  assert.deepStrictEqual(calls, [{}]);
});

test("flow.append(shape, options) passes composite shapes the context of the flow and the options", () => {
  const calls = [];
  const shape = (flow, value, context) => calls.push(context);
  render((root) =>
    root
      .data([1, 2])
      .transform(cm.bind, {x: (d) => d})
      .transform((_, data) => data.map((d) => ({...d, scales: {x: "a scale"}})))
      .append(shape, {fill: "red"}),
  );
  assert.deepStrictEqual(calls[0].scales, {x: "a scale"});
  assert.deepStrictEqual(calls[0].options, {fill: "red"});
});

test("flow.append(shape, options) passes the options of a raw shape as they are", () => {
  const calls = [];
  const format = (d) => `${d}%`;
  const shape = (flow, value, {options}) => calls.push([value, options]);
  shape.raw = true;
  render((root) =>
    root
      .data([1, 2])
      .transform(cm.bind, {x: (d) => d})
      .append(shape, {grid: true, tickFormat: format}),
  );
  const [[value, options]] = calls;
  assert.deepStrictEqual(value, {x: [1, 2]});
  assert.strictEqual(options.grid, true);
  assert.strictEqual(options.tickFormat, format);
});

test("flow.append(shape, options) takes the values of a bound channel named by a string", () => {
  const [shape, calls] = probe();
  render((root) =>
    root
      .data([1, 2])
      .transform(cm.bind, {x: (d) => d, v2: (d) => d * 10})
      .append(shape, {y: "v2", fill: "red", text: "toString"}),
  );
  assert.deepStrictEqual(calls[0].y, [10, 20]);
  // Other strings are constants, even the names of inherited properties.
  assert.deepStrictEqual(calls[0].fill, ["red", "red"]);
  assert.deepStrictEqual(calls[0].text, ["toString", "toString"]);
});

test("flow.append(shape, options) returns a literal that names a channel from a function", () => {
  const [shape, calls] = probe();
  render((root) =>
    root
      .data([1, 2])
      .transform(cm.bind, {x: (d) => d})
      .append(shape, {text: () => "x"}),
  );
  assert.deepStrictEqual(calls[0].text, ["x", "x"]);
});

test("flow.append(shape, options) keeps a color for fill and stroke, even if a channel has its name", () => {
  const [shape, calls] = probe();
  render((root) =>
    root
      .data([5])
      .transform(cm.bind, {x: (d) => d, red: (d) => d})
      .append(shape, {fill: "red", stroke: "red", y: "red"}),
  );
  assert.deepStrictEqual(calls[0].fill, ["red"]);
  assert.deepStrictEqual(calls[0].stroke, ["red"]);
  assert.deepStrictEqual(calls[0].y, [5]);
});

test("flow.append(shape, options) flattens enter and exit states into channels, evaluated per row", () => {
  const [context] = cm
    .flow()
    .data([1, 2])
    .transform(cm.bind, {x: (d) => d, enter: {y: (d) => d * 10, delay: 5}, exit: {fillOpacity: 0}})._values;
  assert.deepStrictEqual(context.value.enterY, [10, 20]);
  assert.deepStrictEqual(context.value.enterDelay, [5, 5]);
  assert.deepStrictEqual(context.value.exitFillOpacity, [0, 0]);
  assert.strictEqual(context.value.enter, undefined);
});

test("flow.append(shape, options) keeps strings that don't name a bound channel as constants, outside encoded flows", () => {
  const [shape, calls] = probe();
  render((root) => root.data([{name: "a"}]).append(shape, {text: "name", fill: "steelblue"}));
  assert.deepStrictEqual(calls[0].text, ["name"]);
  assert.deepStrictEqual(calls[0].fill, ["steelblue"]);
});

// A builtin shape that records the rows it draws and their values.
function drawn() {
  const calls = [];
  const shape = Object.assign((renderer, I, value) => calls.push({I, value}), {builtin: true});
  return [shape, calls];
}

test("flow.append(shape, {filter}) draws the rows that pass the filter, keeping their indices", () => {
  const [shape, calls] = drawn();
  render((root) => root.data([1, 2, 3, 4]).append(shape, {filter: (d) => d % 2 === 0, x: (d) => d * 10}));
  assert.deepStrictEqual(calls[0].I, [1, 3]);
  assert.deepStrictEqual(calls[0].value.x, [10, 20, 30, 40]);
});

test("flow.append(shape, {filter}) takes a constant, an array or a bound channel", () => {
  const [shape, calls] = drawn();
  render((root) => {
    const bound = root.data([1, 2, 3]).transform(cm.bind, {selected: (d) => d > 1});
    bound.append(shape, {filter: false});
    bound.append(shape, {filter: [true, false, true]});
    bound.append(shape, {filter: "selected"});
  });
  assert.deepStrictEqual(
    calls.map(({I}) => I),
    [[], [0, 2], [1, 2]],
  );
});

test("flow.append(shape, {filter}) filters the rows of each group", () => {
  const [shape, calls] = drawn();
  render((root) =>
    root
      .data([[1, 2], [3]])
      .append(cm.g)
      .data((d) => d)
      .append(shape, {filter: (d) => d !== 2}),
  );
  assert.deepStrictEqual(
    calls.map(({I}) => I),
    [[0], [0]],
  );
});

test("flow.append(shape) draws a shape marked overlay over everything the flow draws, where it's nested", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const mark = (fill, overlay) =>
    Object.assign((renderer) => renderer.rect({x: 0, y: 0, width: 1, height: 1, fill}), {
      builtin: true,
      overlay,
    });
  const cell = root.data([{x: 10, y: 20}]).append(cm.g, {x: (d) => d.x, y: (d) => d.y});
  cell.data([0]).append(mark("overlay", true));
  cell.data([0]).append(mark("nested"));
  root.data([0]).append(mark("later"));
  root.render();
  const rects = Array.from(renderer.node().querySelectorAll("rect"), (rect) => rect.getAttribute("fill"));
  assert.deepStrictEqual(rects, ["nested", "later", "overlay"]);
  // It's drawn under the translations of the rows it's nested in.
  const overlay = renderer.node().querySelector('rect[fill="overlay"]');
  assert.match(overlay.parentNode.getAttribute("transform") ?? "", /translate\(10,\s*20\)/);
});

test("flow.append(shape) draws an overlay where it's nested, even after a draw that threw while drawing one", () => {
  let fail = true;
  const overlay = Object.assign(() => {}, {builtin: true, overlay: true});
  const child = Object.assign(
    (renderer) => {
      if (fail) throw new Error("overlay failed");
      renderer.rect({x: 0, y: 0, width: 1, height: 1});
    },
    {builtin: true},
  );
  // The overlay is nested in a translated cell, and its rows translate what's in them; both draws
  // are on the same renderer.
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const draw = () => {
    root
      .data([{x: 10, y: 20}])
      .append(cm.g, {x: (d) => d.x, y: (d) => d.y})
      .data([0])
      .append(overlay, {x: 1, y: 1})
      .append(child);
    root.render();
  };
  assert.throws(draw, /overlay failed/);
  fail = false;
  draw();
  // The rect is drawn under the two translations only, not in the groups the throw left open.
  const transforms = [];
  for (let node = renderer.node().querySelector("rect").parentNode; node !== renderer.node(); node = node.parentNode) {
    transforms.unshift(node.getAttribute("transform")?.replace(/\s/g, "") ?? null);
  }
  assert.deepStrictEqual(transforms, ["translate(10,20)", "translate(1,1)"]);
});

test("flow.append(shape, options) draws the values a context projects, with or without options", () => {
  const [shape, calls] = drawn();
  render((root) => {
    const projected = root.data([1, 2]).transform((flow) =>
      flow._groups.map((group) => ({
        I: group.map((_, i) => i),
        group,
        value: {x: group.map((d) => d)},
        project: (value, render, context, options) => ({...value, x: value.x.map((x) => x * 10), options}),
      })),
    );
    projected.append(shape);
    projected.append(shape, {y: (d) => d.datum});
  });
  assert.deepStrictEqual(
    calls.map(({value}) => value.x),
    [
      [10, 20],
      [10, 20],
    ],
  );
  assert.deepStrictEqual(calls[1].value.options, {y: calls[1].value.options.y});
});

test("flow.append(shape, options) draws the values as they are without a projection", () => {
  const [shape, calls] = drawn();
  render((root) =>
    root
      .data([1, 2])
      .transform(cm.bind, {x: (d) => d})
      .append(shape),
  );
  assert.deepStrictEqual(calls[0].value.x, [1, 2]);
});

// A mark that draws nothing of its own and returns the flow of the data given as data, at x, as its
// outlet, counting how many times it's made.
function outletOf(made = {count: 0}) {
  return cm.mark((flow, value, {group, options: {data}}) => {
    made.count++;
    const rows = typeof data === "function" ? flow.data((i) => data(group[i])) : flow.data(data);
    return rows.transform(cm.bind, {x: (d) => d, y: 0});
  });
}

const circles = (renderer) =>
  Array.from(renderer.node().querySelectorAll("circle"), (circle) => [
    +circle.getAttribute("cx"),
    circle.parentNode.getAttribute("transform"),
  ]);

test("flow.append(mark) returns a flow whose shapes are appended to the outlet the mark returns", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root.append(outletOf(), {data: [10, 20]}).append(cm.circle, {x: "x", y: "y", r: 2});
  root.render();
  assert.deepStrictEqual(circles(renderer), [
    [10, null],
    [20, null],
  ]);
});

test("flow.append(mark) appends to the outlet of each row, at the row, for an outlet nested in the mark's rows", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  root
    .data([[1], [2, 3]])
    .transform(cm.bind, {x: (d, i) => i * 50, y: 0})
    .append(outletOf(), {data: (d) => d})
    .append(cm.circle, {x: "x", y: "y", r: 2});
  root.render();
  assert.deepStrictEqual(circles(renderer), [
    [1, "translate(0,0)"],
    [2, "translate(50,0)"],
    [3, "translate(50,0)"],
  ]);
});

test("flow.append(mark) appends to the rows of a mark that returns no outlet, as for other shapes", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const none = cm.mark((flow) => {
    flow.append(cm.rect, {x: 0, y: 0, width: 1, height: 1});
  });
  root
    .data([1, 2])
    .transform(cm.bind, {x: (d) => d * 10, y: 0})
    .append(none)
    .append(cm.circle, {x: 0, y: 0, r: 2});
  root.render();
  assert.deepStrictEqual(circles(renderer), [
    [0, "translate(10,0)"],
    [0, "translate(20,0)"],
  ]);
});

test("flow.append(mark) takes a flow a mark returns for its outlet only if it's built from the mark's", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const other = cm.mark((flow) => flow.data([5]).append(cm.rect, {x: 0, y: 0, width: 1, height: 1}));
  root.data([1]).transform(cm.bind, {x: 30, y: 0}).append(other).append(cm.circle, {x: 0, y: 0, r: 2});
  root.render();
  assert.deepStrictEqual(circles(renderer), [[0, "translate(30,0)"]]);
});

test("a signal read by a shape appended to a mark's outlet draws it again without making the mark again", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const made = {count: 0};
  const r = cm.signal(2);
  root.append(outletOf(made), {data: [10, 20]}).append(cm.circle, {x: "x", y: "y", r: () => r.value});
  root.render();
  r.value = 4;
  root.render();
  assert.strictEqual(made.count, 1);
  assert.deepStrictEqual(
    Array.from(renderer.node().querySelectorAll("circle"), (circle) => circle.getAttribute("r")),
    ["4", "4"],
  );
});

test("the shapes appended to a mark's outlet follow it when the mark is made again", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const n = cm.signal(1);
  const first = cm.mark((flow) => flow.data([10, 20, 30].slice(0, n.value)).transform(cm.bind, {x: (d) => d, y: 0}));
  root.append(first).append(cm.circle, {x: "x", y: "y", r: 2});
  root.render();
  n.value = 3;
  root.render();
  assert.deepStrictEqual(
    circles(renderer).map(([x]) => x),
    [10, 20, 30],
  );
});

test("a signal read by a shape appended to a mark's outlet as another mark expands draws it again without making either mark again", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const root = cm.flow().renderer(renderer);
  const made = {inner: 0, outer: 0};
  const r = cm.signal(2);
  const inner = cm.mark((flow) => {
    made.inner++;
    return flow.data([10, 20]).transform(cm.bind, {x: (d) => d, y: 0});
  });
  const outer = cm.mark((flow) => {
    made.outer++;
    flow.append(inner).append(cm.circle, {x: "x", y: "y", r: () => r.value});
  });
  root.append(outer);
  root.render();
  r.value = 4;
  root.render();
  assert.deepStrictEqual(made, {inner: 1, outer: 1});
  assert.deepStrictEqual(
    Array.from(renderer.node().querySelectorAll("circle"), (circle) => circle.getAttribute("r")),
    ["4", "4"],
  );
});

test("flow.append(mark) gives what's appended to it the groups of an outlet with many rows", () => {
  const n = 150000;
  const perRow = cm.mark((flow) => flow.data((i) => [i]));
  const appended = cm
    .flow()
    .data(Array.from({length: n}, (_, i) => i))
    .append(perRow);
  assert.strictEqual(appended._groups.length, n);
});

test("flow.append and flow.add throw for what isn't a shape, such as a typo that's undefined", () => {
  const root = cm.flow().renderer(cm.svg({width: 10, height: 10}));
  assert.throws(() => root.data([0]).append(undefined), /invalid shape: undefined/);
  assert.throws(() => root.data([0]).add("circle"), /invalid shape: circle/);
});
