import assert from "node:assert";
import * as d3 from "d3";
import {test, vi} from "vitest";
import "../install-canvas-mock.js";
import "../snapshot.js";
import * as cm from "../../src/index.js";

// A chart drawn again as its selection changes is the same as one drawn anew in its last state: each
// chart is drawn, its selection changed in turn, each change drawn, then compared with the same chart
// drawn once with the last clauses, with their ids of clip paths made the same.
async function equivalent(chart, changes) {
  vi.useFakeTimers({toFake: ["setTimeout", "requestAnimationFrame"]});
  try {
    const selection = cm.selection();
    const incremental = await chart(selection);
    for (const change of changes) {
      change(selection);
      vi.runAllTimers();
    }
    const fresh = await chart(selection);
    const html = (node) =>
      node.outerHTML.replace(/id="[^"]*-(\d+)"/g, 'id="clip-$1"').replace(/url\(#[^)]*-(\d+)\)/g, "url(#clip-$1)");
    assert.strictEqual(html(incremental), html(fresh));
  } finally {
    vi.useRealTimers();
  }
}

const points = Array.from({length: 30}, (_, i) => ({i, x: (i * 7) % 10, y: (i * 3) % 10, s: ["a", "b", "c"][i % 3]}));

test("a scatterplot in facets drawn again by a selection is the same as one drawn anew", async () => {
  await equivalent(
    async (selection) => {
      const renderer = cm.svg({width: 400, height: 200});
      const root = cm.flow().renderer(renderer);
      root
        .data(d3.groups(points, (d) => d.s))
        .transform(cm.encode, {x: ([s]) => s})
        .transform(cm.spreadX)
        .transform(cm.plane)
        .append(cm.g)
        .data(([, rows]) => rows)
        .transform(cm.encode, {x: "x", y: "y", fill: "s", key: "i"})
        .transform(cm.plane, {x: {axis: "bottom"}, y: {axis: "left"}})
        .add(cm.circle, {r: selection.match(4, 2, 2), fill: selection.match((d) => d.fill, "#ccc")});
      root.render();
      return renderer.node();
    },
    [
      (s) => s.set("a", {keys: [1, 2, 3]}),
      (s) => s.set("a", {keys: [4, 5, 25]}),
      (s) => s.set("a", null),
      (s) => s.set("a", {keys: [7]}),
    ],
  );
});

test("stacked columns whose data reads a selection, drawn again, are the same as drawn anew", async () => {
  await equivalent(
    async (selection) => {
      const renderer = cm.svg({width: 400, height: 200});
      const root = cm.flow().renderer(renderer);
      root
        .data(() => points.filter((d) => selection.test({datum: d}, {empty: true})))
        .transform(cm.encode, {x: "x", y: () => 1, fill: "s"})
        .transform(cm.spreadX, {domain: d3.range(10)})
        .transform(cm.stackY, {order: ["a", "b", "c"]})
        .transform(cm.plane, {fill: {domain: ["a", "b", "c"], legend: true}})
        .add(cm.rect)
        .add(cm.legend, {fill: {as: selection}});
      root.render();
      return renderer.node();
    },
    [
      (s) => s.set("legend", {value: (d) => d.s, values: ["a"]}),
      (s) => s.set("legend", {value: (d) => d.s, values: ["b", "c"]}),
      (s) => s.set("legend", null),
    ],
  );
});

test("a multi-line chart with a shared tip, drawn again as it's hovered, is the same as drawn anew", async () => {
  const series = d3.range(20).flatMap((t) => ["a", "b"].map((s) => ({t, v: s === "a" ? t : 20 - t, s})));
  await equivalent(
    async (selection) => {
      const renderer = cm.svg({width: 400, height: 200});
      const root = cm.flow().renderer(renderer);
      root
        .data(series)
        .transform(cm.encode, {x: "t", y: "v", stroke: "s"})
        .transform(cm.plane, {y: {grid: true}})
        .add(cm.lineY)
        .add(cm.circle, {filter: selection, r: 3, fill: "stroke"})
        .add(cm.tip, {filter: selection, shared: true, rule: true});
      root.render();
      return renderer.node();
    },
    [
      (s) => s.set("hover", {value: (d) => d.t, values: [3]}),
      (s) => s.set("hover", {value: (d) => d.t, values: [15]}),
      (s) => s.set("hover", {value: (d) => d.t, values: [9]}),
    ],
  );
});

test("a pie in cm.polar drawn again by a selection is the same as drawn anew", async () => {
  await equivalent(
    async (selection) => {
      const renderer = cm.svg({width: 200, height: 200});
      const root = cm.flow().renderer(renderer);
      root
        .data(["a", "b", "c", "d"].map((name, i) => ({name, v: i + 1})))
        .transform(cm.encode, {x: "v", fill: "name"})
        .transform(cm.stackX)
        .transform(cm.polar)
        .add(cm.wedge, {fillOpacity: selection.match(1, 0.3)})
        .add(cm.tip, {filter: selection, title: "name"});
      root.render();
      return renderer.node();
    },
    [
      (s) => s.set("hover", {value: (d) => d.name, values: ["b"]}),
      (s) => s.set("hover", {value: (d) => d.name, values: ["d"]}),
    ],
  );
});

test("a shape drawing fewer elements doesn't make those drawn after it be created again, such as the legend after bars filtered", () => {
  vi.useFakeTimers({toFake: ["setTimeout", "requestAnimationFrame"]});
  try {
    const selection = cm.selection();
    const renderer = cm.svg({width: 400, height: 200});
    const root = cm.flow().renderer(renderer);
    root
      .data(() => points.filter((d) => selection.test({datum: d}, {empty: true})))
      .transform(cm.encode, {x: "x", y: () => 1, fill: "s"})
      .transform(cm.spreadX, {domain: d3.range(10)})
      .transform(cm.stackY, {order: ["a", "b", "c"]})
      .transform(cm.plane, {x: {axis: null}, y: {axis: null}, fill: {domain: ["a", "b", "c"], legend: true}})
      .add(cm.rect)
      .add(cm.legend, {fill: {as: selection}});
    root.render();
    const node = renderer.node();
    // The legend's swatches, 10 high, and texts, drawn after the bars.
    const legend = () => Array.from(node.querySelectorAll("rect[height='10'], text"));
    const bars = () => node.querySelectorAll("rect").length - node.querySelectorAll("rect[height='10']").length;
    const [before, barsBefore] = [legend(), bars()];
    selection.set("legend", {value: (d) => d.s, values: ["a"]});
    vi.runAllTimers();
    // A third of the bars are drawn, and every element of the legend is the one it was.
    assert.strictEqual(bars(), barsBefore / 3);
    const after = legend();
    assert.strictEqual(after.length, before.length);
    assert.ok(after.every((element, i) => element === before[i]));
  } finally {
    vi.useRealTimers();
  }
});
