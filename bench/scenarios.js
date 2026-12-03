import * as d3 from "d3";
import * as cm from "../src/index.js";
import * as V from "./vega.js";

// The scenarios of the benchmark, run in jsdom by redraw.spec.js and in a browser by browser/: each
// builds a chart, in Charming and in Vega-Lite, the same chart on the same data, with updates, such
// as brush moves. An update of Charming dispatches events to the chart, then renders its flows, so
// that a redraw is timed alone, rather than with the wait for the next frame; an update of Vega-Lite
// replaces the store of its selection and runs the view until it's rendered. The data is loaded by
// load, such as load("penguins.csv"), as rows typed by d3.autoType.

// Counts the writes to the DOM: attributes set or removed, and nodes inserted or removed.
export const writes = {count: 0};

export function countWrites() {
  for (const [proto, names] of [
    [Element.prototype, ["setAttribute", "removeAttribute"]],
    [Node.prototype, ["appendChild", "insertBefore", "removeChild"]],
  ]) {
    for (const name of names) {
      const f = proto[name];
      proto[name] = function (...args) {
        writes.count++;
        return f.apply(this, args);
      };
    }
  }
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// Times updates, each until it's drawn, after a round of them to warm up; settle waits for what an
// update draws, such as the layout of the page in a browser, after it's rendered.
async function time(updates, settle) {
  for (const update of updates) (await update(), settle());
  const times = [];
  writes.count = 0;
  for (const update of updates) {
    const t = performance.now();
    await update();
    settle();
    times.push(performance.now() - t);
  }
  return {median: +median(times).toFixed(2), writes: Math.round(writes.count / updates.length)};
}

// Runs a scenario in Charming and in Vega-Lite, with the time of each phase of Charming's redraws;
// settle waits for what's drawn, such as the layout of the page, and the charts are removed after.
export async function run(scenario, load, settle = () => {}) {
  const charming = await scenario.charming(load);
  const timings = {replay: 0, expand: 0, draw: 0};
  const updates = charming.updates.map((update) => () => {
    update();
    for (const flow of charming.flows) flow.render();
  });
  for (const flow of charming.flows) flow._context.timings = timings;
  const c = await time(updates, settle);
  for (const flow of charming.flows) delete flow._context.timings;
  for (const node of charming.nodes) node.remove();
  const n = updates.length;
  // The phases of the warm-up and of the updates timed.
  const phases = Object.fromEntries(Object.entries(timings).map(([k, v]) => [k, +(v / (2 * n)).toFixed(2)]));
  const vega = await scenario.vega(load);
  const v = await time(
    vega.updates.map((update) => () => update(vega.view)),
    settle,
  );
  vega.view.finalize();
  vega.container.remove();
  return [
    {name: scenario.name, library: "Charming", updates: n, ...c, ...phases},
    {name: scenario.name, library: "Vega-Lite", updates: vega.updates.length, ...v},
  ];
}

const event = (node, type, x, y, init = {}) =>
  node.dispatchEvent(new MouseEvent(type, {clientX: x, clientY: y, ...init}));

// The position of a text of a chart, in the coordinates of its node, such as of a legend's item.
function textAt(node, label) {
  const t = Array.from(node.querySelectorAll("text")).find((t) => t.textContent === label);
  let [x, y] = [+t.getAttribute("x") + 2, +t.getAttribute("y") + 4];
  for (let g = t.parentNode; g !== node; g = g.parentNode) {
    const m = /translate\(([-\d.]+),\s*([-\d.]+)\)/.exec(g.getAttribute("transform") ?? "");
    if (m) [x, y] = [x + +m[1], y + +m[2]];
  }
  return [x, y];
}

// The node of a renderer, in the page, so that it's laid out in a browser.
function mount(renderer) {
  const node = renderer.node();
  document.body.append(node);
  return node;
}

async function stocksOf(load) {
  const symbols = ["AAPL", "AMZN", "GOOG", "IBM"];
  const tables = await Promise.all(symbols.map((symbol) => load(`${symbol.toLowerCase()}.csv`)));
  return symbols.flatMap((Symbol, i) => tables[i].map((d) => ({Symbol, ...d})));
}

const fields = ["culmen_length_mm", "culmen_depth_mm", "flipper_length_mm", "body_mass_g"];

const matrix = {
  name: "scatterplot matrix, brushing",
  async charming(load) {
    const penguins = await load("penguins.csv");
    const brush = cm.selection();
    const renderer = cm.svg({width: 800, height: 800});
    const root = cm.flow().renderer(renderer);
    root
      .data(d3.cross(fields, fields))
      .transform(cm.encode, {x: ([fx]) => fx, y: ([, fy]) => fy})
      .transform(cm.spreadX, {domain: fields})
      .transform(cm.spreadY, {domain: fields.slice().reverse()})
      .transform(cm.plane, {x: {label: null, tickSize: 0}, y: {label: null, tickSize: 0, tickRotate: -90}})
      .append(cm.g)
      .data(([fx, fy]) =>
        penguins
          .map((d, id) => ({id, x: d[fx], y: d[fy], species: d.species}))
          .filter((d) => Number.isFinite(d.x) && Number.isFinite(d.y)),
      )
      .transform(cm.encode, {x: "x", y: "y", fill: "species", key: "id"})
      .transform(cm.plane, {resolve: {x: "independent", y: "independent"}, x: {axis: "bottom"}, y: {axis: "left"}})
      .add(cm.annotate(cm.rect), {fill: "none", stroke: "currentColor"})
      .add(cm.circle, {r: brush.match(3, 1.5, 1.5), fill: brush.match((d) => d.fill, "#ccc")})
      .add(cm.brush, {as: brush});
    root.render();
    const node = mount(renderer);
    // The node is at the origin of the page, in its own coordinates.
    node.getBoundingClientRect = () => ({left: 0, top: 0, width: 800, height: 800, right: 800, bottom: 800});
    event(node, "pointerdown", 300, 230);
    const updates = Array.from({length: 20}, (_, k) => () => event(node, "pointermove", 320 + k * 3, 250 + k * 3));
    return {flows: [root], nodes: [node], updates};
  },
  async vega(load) {
    const penguins = await load("penguins.csv");
    const {view, container} = await V.viewOf(V.matrixSpec(penguins, fields));
    const updates = Array.from(
      {length: 20},
      (_, k) => (view) =>
        V.select(view, "brush_store", [V.matrixTuple(fields[0], fields[1], [40, 42 + k * 0.3], [15, 17 + k * 0.15])]),
    );
    return {view, container, updates};
  },
};

function crossfilter(k) {
  const measures = ["precipitation", "temp_max", "wind"];
  const daysOf = async (load) => (await load("seattle-weather.csv")).flatMap((d) => Array.from({length: k}, () => d));
  return {
    name: `crossfilter ×${k}, brushing`,
    async charming(load) {
      const days = await daysOf(load);
      const brush = cm.selection({resolve: "intersect"});
      const views = measures.map((field) => {
        const renderer = cm.svg({width: 640, height: 160});
        const root = cm.flow().renderer(renderer);
        root
          .data(() => [
            ...days.map((d) => ({...d, layer: "all"})),
            ...days
              .filter((d) => brush.test({datum: d}, {except: field, empty: true}))
              .map((d) => ({...d, layer: "selected"})),
          ])
          .transform(cm.encode, {x: field, fill: "layer"})
          .transform(cm.binX, {y: "count", thresholds: 20})
          .transform(cm.plane, {fill: {domain: ["all", "selected"], range: ["#ddd", "steelblue"]}})
          .add(cm.rect)
          .add(cm.brushX, {as: brush, source: field});
        root.render();
        const node = mount(renderer);
        node.getBoundingClientRect = () => ({left: 0, top: 0, width: 640, height: 160, right: 640, bottom: 160});
        return {root, node};
      });
      const {node} = views[1];
      event(node, "pointerdown", 300, 80);
      const updates = Array.from({length: 10}, (_, i) => () => event(node, "pointermove", 360 + i * 10, 80));
      return {flows: views.map(({root}) => root), nodes: views.map(({node}) => node), updates};
    },
    async vega(load) {
      const days = await daysOf(load);
      const {view, container} = await V.viewOf(V.crossfilterSpec(days, measures));
      const updates = Array.from(
        {length: 10},
        (_, i) => (view) => V.select(view, "brush_store", [V.crossfilterTuple("temp_max", [5, 10 + i])]),
      );
      return {view, container, updates};
    },
  };
}

const multiLine = {
  name: "multi-line, hovering",
  async charming(load) {
    const data = await stocksOf(load);
    const hover = cm.selection();
    const renderer = cm.svg({width: 640, height: 400});
    const root = cm.flow().renderer(renderer);
    root
      .data(data)
      .transform(cm.encode, {x: "Date", y: "Close", stroke: "Symbol"})
      .transform(cm.plane, {y: {grid: true}, stroke: {legend: true}})
      .add(cm.lineY)
      .add(cm.circle, {filter: hover, r: 3.5, fill: "stroke"})
      .add(cm.nearestX, {as: hover, shared: "x"})
      .add(cm.tip, {filter: hover, shared: true, rule: true});
    root.render();
    const node = mount(renderer);
    node.getBoundingClientRect = () => ({left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400});
    const updates = Array.from({length: 20}, (_, k) => () => event(node, "pointermove", 100 + k * 20, 200));
    return {flows: [root], nodes: [node], updates};
  },
  async vega(load) {
    const data = await stocksOf(load);
    const {view, container} = await V.viewOf(V.multiLineSpec(data));
    const dates = data.filter((d) => d.Symbol === "AAPL").map((d) => d.Date);
    const updates = Array.from(
      {length: 20},
      (_, k) => (view) =>
        V.select(view, "hover_store", [V.hoverTuple(dates[Math.floor(((k + 0.5) / 20) * dates.length)])]),
    );
    return {view, container, updates};
  },
};

const legend = {
  name: "stacked columns, legend clicks",
  async charming(load) {
    const data = await load("population-state-age.csv");
    const ages = Array.from(new Set(data.map((d) => d.age)));
    const chosen = cm.selection();
    const renderer = cm.svg({width: 640, height: 400});
    const root = cm.flow().renderer(renderer);
    root
      .data(() => data.filter((d) => chosen.test({datum: d}, {empty: true})))
      .transform(cm.encode, {x: "state", y: "population", fill: "age"})
      .transform(cm.spreadX)
      .transform(cm.stackY, {order: ages})
      .transform(cm.plane, {y: {tickFormat: "s"}, fill: {domain: ages, legend: true}})
      .add(cm.rect)
      .add(cm.legend, {fill: {as: chosen, multiple: true}});
    root.render();
    const node = mount(renderer);
    node.getBoundingClientRect = () => ({left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400});
    // Each age toggled in turn, on, then off.
    const updates = [...ages, ...ages].map((age) => () => {
      const [x, y] = textAt(node, age);
      event(node, "pointerdown", x, y);
      event(node, "pointerup", x, y);
    });
    return {flows: [root], nodes: [node], updates};
  },
  async vega(load) {
    const data = await load("population-state-age.csv");
    const ages = Array.from(new Set(data.map((d) => d.age)));
    const {view, container} = await V.viewOf(V.legendSpec(data, ages));
    const chosen = new Set();
    const updates = [...ages, ...ages].map((age) => (view) => {
      if (chosen.has(age)) chosen.delete(age);
      else chosen.add(age);
      return V.select(view, "chosen_store", V.legendTuples(Array.from(chosen)));
    });
    return {view, container, updates};
  },
};

export const scenarios = [matrix, crossfilter(1), crossfilter(10), multiLine, legend];
