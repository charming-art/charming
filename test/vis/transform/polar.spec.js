import assert from "node:assert";
import * as d3 from "d3";
import {test, vi} from "vitest";
import "../../install-canvas-mock.js";
import * as cm from "../../../src/index.js";
import {widthOf} from "../../../src/vis/shape/axisUtils.js";
import {assertAllInDelta, assertInDelta, textBox} from "../../helpers.js";

// A 200 × 200 renderer with a margin of 0: the center is (100, 100) and the radius is 100.
function polared(data, channels, transforms = [], options = {}, renderer = cm.svg({width: 200, height: 200})) {
  let flow = cm.flow().renderer(renderer).data(data).transform(cm.encode, channels);
  for (const transform of transforms) flow = flow.transform(transform);
  return flow.transform(cm.polar, {margin: 0, ...options})._values[0];
}

const letters = [
  {letter: "A", n: 4},
  {letter: "B", n: 1},
];

test("cm.polar turns the bands of cm.spreadX into angles, clockwise from 12 o'clock", () => {
  const {value, scales} = polared(letters, {x: "letter", y: "n"}, [cm.spreadX]);
  const band = d3
    .scaleBand(["A", "B"], [0, 2 * Math.PI])
    .padding(0.1)
    .align(0.5);
  assertAllInDelta(value.x, [band("A"), band("B")]);
  assertAllInDelta(value.x1, [band("A") + band.bandwidth(), band("B") + band.bandwidth()]);
  assert.strictEqual(scales.x.type, "band");
  assert.deepStrictEqual(scales.x.domain, ["A", "B"]);
  assert.deepStrictEqual(scales.x.range, [0, 2 * Math.PI]);
});

test("cm.polar turns a stack along x into one full turn, for a pie", () => {
  const {value} = polared(letters, {x: "n"}, [cm.stackX]);
  assertAllInDelta(value.x1, [0, (4 / 5) * 2 * Math.PI]);
  assertAllInDelta(value.x, [(4 / 5) * 2 * Math.PI, 2 * Math.PI]);
});

test("cm.polar maps x to [startAngle, endAngle]", () => {
  const {value} = polared(letters, {x: "n"}, [cm.stackX], {startAngle: -Math.PI / 2, endAngle: Math.PI / 2});
  assertAllInDelta(value.x1, [-Math.PI / 2, (4 / 5) * Math.PI - Math.PI / 2]);
});

test("cm.polar maps y to the radius with a radial scale by default, else with the type of its scale", () => {
  const {value, scales} = polared(letters, {x: "letter", y: "n"}, [cm.spreadX]);
  // A radial scale: radius 100 for 4 and sqrt(1 / 4) × 100 for 1, from 0 at the center.
  assertAllInDelta(value.y, [100, 50]);
  assertAllInDelta(value.y1, [0, 0]);
  assert.strictEqual(scales.y.type(1), 50);
  const named = polared(letters, {x: "letter", y: "n"}, [cm.spreadX], {y: {type: "radial"}});
  assertAllInDelta(named.value.y, [100, 50]);
  const linear = polared(letters, {x: "letter", y: "n"}, [cm.spreadX], {y: {type: "linear"}});
  assertAllInDelta(linear.value.y, [100, 25]);
});

test("cm.polar starts the radius at innerRadius, a fraction of the radius", () => {
  const {value, frame} = polared(letters, {x: "letter", y: "n"}, [cm.spreadX], {
    innerRadius: 0.5,
    y: {type: "linear"},
  });
  assertAllInDelta(value.y1, [50, 50]);
  assertAllInDelta(value.y, [100, 62.5]);
  assert.strictEqual(frame.innerRadius, 50);
});

test("cm.polar spans the whole radius without y, so that a pie needs no y", () => {
  const {value} = polared(letters, {x: "n"}, [cm.stackX], {innerRadius: 0.25});
  assert.deepStrictEqual(value.y, [100, 100]);
  assert.deepStrictEqual(value.y1, [25, 25]);
});

test("cm.polar records the center in cx and cy, and its frame and scales", () => {
  const {value, frame, scales, hints} = polared(letters, {x: "letter", y: "n", fill: "letter"}, [cm.spreadX], {
    margin: 10,
  });
  assert.deepStrictEqual(value.cx, [100, 100]);
  assert.deepStrictEqual(value.cy, [100, 100]);
  assert.deepStrictEqual(frame, {
    type: "polar",
    cx: 100,
    cy: 100,
    innerRadius: 0,
    outerRadius: 90,
    startAngle: 0,
    endAngle: 2 * Math.PI,
    left: 10,
  });
  assert.deepStrictEqual(value.fill, ["#5470c6", "#91cc75"]);
  assert.deepStrictEqual(scales.fill.domain, ["A", "B"]);
  assert.strictEqual(hints, undefined);
});

test("cm.polar sizes a renderer without a size to 640 by 640", () => {
  const renderer = cm.svg();
  const {frame} = polared(letters, {x: "n"}, [cm.stackX], {margin: undefined}, renderer);
  assert.deepStrictEqual([renderer._props.width, renderer._props.height], [640, 640]);
  assert.deepStrictEqual([frame.cx, frame.cy, frame.outerRadius], [320, 320, 280]);
});

test("cm.polar throws an error without channels or a renderer", () => {
  assert.throws(() => cm.polar(cm.flow(), undefined), /No channels/);
  assert.throws(() => cm.polar(cm.flow(), []), /No renderer/);
});

test("cm.polar keeps the series of fill in z, and records a UTC time scale for dates", () => {
  const data = [new Date("2000-01-01"), new Date("2001-01-01")].map((date, i) => ({date, k: `${i}`}));
  const {value, scales} = polared(data, {x: "date", fill: "k"});
  assert.deepStrictEqual(value.z, ["0", "1"]);
  assert.strictEqual(scales.x.type, "utc");
});

test("cm.polar maps channels that share the radius, and records scales with apply", () => {
  const data = [
    {x: "A", y: 1, top: 4},
    {x: "B", y: 2, top: 3},
  ];
  const {value, scales} = polared(data, {x: "x", y: "y", top: {value: "top", scale: "y"}}, [cm.spreadX], {
    y: {type: "linear"},
  });
  assert.deepStrictEqual(scales.y.domain, [0, 4]);
  assertAllInDelta(value.top, [100, 75]);
  assert.strictEqual(scales.y.apply(2), 50);
});

test("cm.polar takes the options of a named scale of the radius", () => {
  const {scales} = polared(letters, {x: "letter", y: {value: "n", scale: "r"}}, [cm.spreadX], {
    r: {type: "linear"},
  });
  assert.strictEqual(scales.y.apply(2), 50);
});

test("cm.polar draws a nested chart in a width × height box around its parent point", () => {
  const renderer = cm.svg({width: 200, height: 100});
  const root = cm.flow().renderer(renderer);
  const [a, b] = root
    .data([
      {x: 0, y: 0, rows: [{n: 1}, {n: 3}]},
      {x: 1, y: 1, rows: [{n: 2}]},
    ])
    .transform(cm.encode, {x: "x", y: "y"})
    .transform(cm.plane)
    .append(cm.g)
    .data((d) => d.rows)
    .transform(cm.encode, {x: "n"})
    .transform(cm.stackX)
    .transform(cm.polar, {width: 40, height: 40, resolve: {x: "independent"}})._values;
  assert.deepStrictEqual([a.frame.cx, a.frame.cy, a.frame.outerRadius], [0, 0, 20]);
  // Each pie is a full turn.
  assertInDelta(Math.max(...a.value.x), 2 * Math.PI);
  assertInDelta(Math.max(...b.value.x), 2 * Math.PI);
});

test("cm.polar({clip: true}) clips marks to its disc, or its ring, around the center", () => {
  const disc = polared([1, 2], {x: (d) => d}, [], {clip: true});
  assert.strictEqual(disc.clip.x, 100);
  assert.strictEqual(disc.clip.y, 100);
  assert.strictEqual(disc.clip.d, d3.arc()({innerRadius: 0, outerRadius: 100, startAngle: 0, endAngle: 2 * Math.PI}));
  const ring = polared([1, 2], {x: (d) => d}, [], {clip: true, innerRadius: 0.5});
  assert.strictEqual(ring.clip.d, d3.arc()({innerRadius: 50, outerRadius: 100, startAngle: 0, endAngle: 2 * Math.PI}));
  assert.strictEqual(polared([1, 2], {x: (d) => d}).clipped, false);
});

test("cm.polar({clip: true}) clips marks, but not axes", () => {
  const renderer = cm.svg({width: 200, height: 200});
  cm.flow()
    .renderer(renderer)
    .data([1, 2, 3])
    .transform(cm.encode, {x: (d) => d, y: (d) => d})
    .transform(cm.polar, {clip: true})
    .add(cm.axis)
    .add(cm.circle, {r: 3})
    .add(cm.circle, {r: 300, clip: false})
    .render();
  const node = renderer.node();
  assert.strictEqual(node.querySelector("clipPath > path").getAttribute("transform"), "translate(100,100)");
  // A mark can opt out.
  const big = Array.from(node.querySelectorAll("circle")).filter((circle) => +circle.getAttribute("r") === 300);
  assert.strictEqual(big.length, 3);
  for (const circle of big) assert.ok(!circle.closest("[clip-path]"));
  for (const circle of node.querySelectorAll("circle")) {
    if (+circle.getAttribute("r") === 3) assert.ok(circle.closest("[clip-path]"));
  }
  for (const text of node.querySelectorAll("text")) assert.ok(!text.closest("[clip-path]"));
});

test("cm.polar takes the domain of the angle in scales", () => {
  const {value} = polared([{v: 1}, {v: 2}], {x: "v"}, [], {x: {domain: [0, 4]}});
  assertAllInDelta(value.x, [Math.PI / 2, Math.PI]);
});

test("cm.polar reverses the angle and the radius of reversed scales", () => {
  const forward = polared([{v: 1}, {v: 3}], {x: "v"}, [], {x: {domain: [0, 4]}});
  const reversed = polared([{v: 1}, {v: 3}], {x: "v"}, [], {x: {domain: [0, 4], reverse: true}});
  assertAllInDelta(forward.value.x, [Math.PI / 2, (3 * Math.PI) / 2]);
  assertAllInDelta(reversed.value.x, [(3 * Math.PI) / 2, Math.PI / 2]);
  const radius = polared([{v: 1}, {v: 2}], {x: () => 0, y: "v"}, [], {
    y: {type: "linear", domain: [0, 4], reverse: true},
  });
  assertAllInDelta(radius.value.y, [75, 50]);
  // A named radius is reversed too.
  const named = polared([{v: 1}, {v: 2}], {x: () => 0, y: {value: "v", scale: "r"}}, [], {
    r: {type: "linear", domain: [0, 4], reverse: true},
  });
  assertAllInDelta(named.value.y, [75, 50]);
});

// The frame of a polar chart of the given angles, with the options of cm.polar, and the boxes of its
// texts, measured like Plot's.
function polarLayout(options, labels = ["a", "b", "c", "d"], size = 400) {
  const renderer = cm.svg({width: size, height: size});
  const root = cm.flow().renderer(renderer);
  const [context] = root
    .data(labels.map((k) => ({k, v: 1})))
    .transform(cm.encode, {x: "k", y: "v"})
    .transform(cm.spreadX)
    .transform(cm.polar, options)._values;
  root.render();
  return [context.frame, Array.from(renderer.node().querySelectorAll("text"))];
}

test("cm.polar keeps its default margin of 40 without what's drawn past its disc", () => {
  const [frame] = polarLayout({});
  assert.deepStrictEqual([frame.cx, frame.cy, frame.outerRadius], [200, 200, 160]);
});

test("cm.polar grows its margins so that the tick labels of an outer angle axis fit, 3px from the edges", () => {
  const long = ["a long label", "another long label", "a third long label", "the last long label"];
  const [frame, texts] = polarLayout({x: {axis: "outer"}}, long);
  assert.ok(frame.outerRadius < 160);
  for (const {text, x0, x1} of texts.map(textBox)) assert.ok(x0 >= 3 - 0.01 && x1 <= 400 - 3 + 0.01, text);
  // The labels of an inner axis are in the hole, so the margins stay as they are.
  const [inner] = polarLayout({innerRadius: 0.5, x: {axis: "inner"}}, long);
  assert.strictEqual(inner.outerRadius, 160);
});

test("cm.polar keeps a given margin as it is", () => {
  const long = ["a long label", "another long label", "a third long label", "the last long label"];
  const [frame] = polarLayout({margin: 20, x: {axis: "outer"}}, long);
  assert.strictEqual(frame.outerRadius, 180);
  const [left] = polarLayout({marginLeft: 20, marginRight: 20, x: {axis: "outer"}}, long);
  assert.strictEqual(left.cx, 200);
});

test("cm.polar grows its right margin so that its legends on the right fit", () => {
  const renderer = cm.svg({width: 400, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data([
      {k: "a category with a long name", v: 1},
      {k: "b", v: 2},
    ])
    .transform(cm.encode, {x: "v", fill: "k"})
    .transform(cm.stackX)
    .transform(cm.polar, {fill: {legend: "right"}})
    .add(cm.wedge);
  root.render();
  const label = Array.from(renderer.node().querySelectorAll("text")).find((t) =>
    t.textContent.startsWith("a category"),
  );
  assert.strictEqual(label.textContent, "a category with a long name");
  assert.ok(+label.getAttribute("x") + widthOf(label.textContent) <= 400 - 3 + 1e-6);
});

test("cm.polar keeps its legends at the top clear of its outer labels as its left margin grows", () => {
  const renderer = cm.svg({width: 400, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(d3.range(24).map((i) => ({k: `a rather long category ${i}`, v: 1})))
    .transform(cm.encode, {x: "k", y: "v", fill: "k"})
    .transform(cm.spreadX)
    .transform(cm.polar, {x: {axis: "outer"}, fill: {legend: true}})
    .add(cm.wedge);
  root.render();
  const node = renderer.node();
  const swatches = Array.from(node.querySelectorAll("rect")).filter((r) => r.getAttribute("width") === "10");
  const bottom = Math.max(...swatches.map((r) => +r.getAttribute("y") + 10));
  // The tick labels of the angles, rather than the labels of the swatches beside them, sit under the
  // legend.
  const ofSwatch = (t) =>
    swatches.some(
      (r) =>
        Math.abs(+r.getAttribute("x") + 14 - +t.getAttribute("x")) < 1e-6 &&
        Math.abs(+r.getAttribute("y") - 1 - +t.getAttribute("y")) < 1e-6,
    );
  const ticks = Array.from(node.querySelectorAll("text")).filter(
    (t) => t.textContent.startsWith("a rather") && !ofSwatch(t),
  );
  assert.ok(ticks.length > 0);
  for (const {text, y0} of ticks.map(textBox)) assert.ok(y0 >= bottom - 1e-6, text);
});

test("cm.polar adds its legends on the right to a given margin, like cm.plane", () => {
  const renderer = cm.svg({width: 400, height: 400});
  const root = cm.flow().renderer(renderer);
  const [context] = root
    .data([
      {k: "a category with a long name", v: 1},
      {k: "b", v: 2},
    ])
    .transform(cm.encode, {x: "v", fill: "k"})
    .transform(cm.stackX)
    .transform(cm.polar, {margin: 20, fill: {legend: "right"}})._values;
  root.add(cm.wedge);
  root.render();
  const {cx, outerRadius} = context.frame;
  const legendWidth = 10 + 4 + widthOf("a category with a long name");
  // The right margin is 20, then 12, the legend and 3px, and the disc, held by the width, touches it.
  assertInDelta(cx + outerRadius, 400 - (20 + 12 + legendWidth + 3));
  // The legend starts 20 + 12 past the disc, and ends 3px from the right of the chart.
  const swatch = Array.from(renderer.node().querySelectorAll("rect")).find((r) => r.getAttribute("width") === "10");
  assertInDelta(+swatch.getAttribute("x"), cx + outerRadius + 20 + 12);
  const label = Array.from(renderer.node().querySelectorAll("text")).find((t) =>
    t.textContent.startsWith("a category"),
  );
  assertInDelta(+label.getAttribute("x") + widthOf(label.textContent), 400 - 3);
});

test("cm.polar starts its legends on the right past its outer labels", () => {
  const renderer = cm.svg({width: 500, height: 400});
  const root = cm.flow().renderer(renderer);
  root
    .data(["north", "a long label at three o'clock", "south", "west"].map((k) => ({k, v: 1})))
    .transform(cm.encode, {x: "k", y: "v", fill: "k"})
    .transform(cm.spreadX, {align: 0, paddingOuter: 0, paddingInner: 0})
    .transform(cm.polar, {x: {axis: "outer"}, fill: {legend: "right"}})
    .add(cm.wedge);
  root.render();
  const node = renderer.node();
  const swatches = Array.from(node.querySelectorAll("rect")).filter((r) => r.getAttribute("width") === "10");
  const ticks = Array.from(node.querySelectorAll("text")).filter(
    (t) => t.getAttribute("text-anchor") === "start" && !t.getAttribute("dominant-baseline")?.includes("before"),
  );
  const end = Math.max(...ticks.map((t) => +t.getAttribute("x") + widthOf(t.textContent)));
  for (const r of swatches) assert.ok(+r.getAttribute("x") >= end + 12 - 1e-6);
});

test("cm.polar keeps its outer labels clear of the rows of the titles of its axes", () => {
  const renderer = cm.svg({width: 300, height: 300});
  const root = cm.flow().renderer(renderer);
  root
    .data(d3.range(12).map((i) => ({k: `label ${i}`, v: i + 1})))
    .transform(cm.encode, {x: "k", y: "v"})
    .transform(cm.spreadX)
    .transform(cm.polar, {x: {axis: "outer", label: "Angle"}, y: {axis: true, label: "Radius"}})
    .add(cm.wedge);
  root.render();
  const texts = Array.from(renderer.node().querySelectorAll("text")).filter((t) => t.textContent.startsWith("label"));
  // Under the radius's title, 3 + 10, and over the angle's, 300 - 3 - 10, by a gap of 6.
  for (const {text, y0, y1} of texts.map(textBox)) {
    assert.ok(y0 >= 3 + 10 + 6 - 1e-3 && y1 <= 300 - 3 - 10 - 6 + 1e-3, text);
  }
});

test("cm.polar takes the options of scales that change their values and domains, such as zero and nice", () => {
  const renderer = cm.svg({width: 200, height: 200});
  const [context] = cm
    .flow()
    .renderer(renderer)
    .data([{v: 3}, {v: 97}])
    .transform(cm.encode, {x: "v", y: "v"})
    .transform(cm.polar, {
      margin: 0,
      x: {nice: true},
      y: {type: "linear", zero: true, transform: (d) => d / 10},
    })._values;
  assert.deepStrictEqual(context.scales.x.domain, [0, 100]);
  assert.deepStrictEqual(context.scales.y.domain, [0, 9.7]);
});

// Draws shapes in a 200 × 200 polar frame without margins, centered at 100, 100, its radius from 0
// to 100, with x from 0 to 4 a turn and y from 0 to 10 the radius, and returns the svg.
function polarShapes(data, channels, add) {
  const renderer = cm.svg({width: 200, height: 200});
  const root = cm.flow().renderer(renderer);
  const flow = root
    .data(data)
    .transform(cm.encode, channels)
    .transform(cm.polar, {margin: 0, x: {domain: [0, 4]}, y: {domain: [0, 10], type: "linear"}});
  add(flow);
  root.render();
  return renderer.node();
}

const attrs = (node, selector, keys) =>
  Array.from(node.querySelectorAll(selector), (e) => keys.map((k) => Math.round(+e.getAttribute(k) * 100) / 100));

test("cm.circle in cm.polar is drawn at the point of its angle and radius", () => {
  // t 1 is at 3 o'clock and t 2 at 6, at radii of 50 and 80.
  const node = polarShapes(
    [
      {t: 1, v: 5},
      {t: 2, v: 8},
    ],
    {x: "t", y: "v"},
    (flow) => flow.add(cm.circle, {r: 3}),
  );
  assert.deepStrictEqual(attrs(node, "circle", ["cx", "cy"]), [
    [150, 100],
    [100, 180],
  ]);
});

test("cm.link in cm.polar is drawn from the point of x and y to that of x1 and y1", () => {
  // From t 0 at a radius of 20 to t 1 at 50: from 12 to 3 o'clock.
  const node = polarShapes([{t: 0, t1: 1, v: 2, v1: 5}], {x: "t", x1: "t1", y: "v", y1: "v1"}, (flow) =>
    flow.add(cm.link, {stroke: "black"}),
  );
  assert.deepStrictEqual(attrs(node, "line", ["x1", "y1", "x2", "y2"]), [[100, 80, 150, 100]]);
});

test("cm.circle and cm.text in cm.polar are centered in the wedge of their rows, unless a position is given alone", () => {
  // A wedge from t 0 to 1 and from a radius of 40 to 80: its middle is at 45° and 60.
  const data = [{t: 0, t1: 1, v: 4, v1: 8, label: "a"}];
  const channels = {x: "t", x1: "t1", y: "v", y1: "v1"};
  const m = [100 + 60 * Math.SQRT1_2, 100 - 60 * Math.SQRT1_2].map((v) => Math.round(v * 100) / 100);
  const node = polarShapes(data, channels, (flow) => flow.add(cm.circle, {r: 3}).add(cm.text, {text: "label"}));
  assert.deepStrictEqual(attrs(node, "circle", ["cx", "cy"]), [m]);
  assert.deepStrictEqual(attrs(node, "text", ["x", "y"]), [m]);
  assert.strictEqual(node.querySelector("text").getAttribute("text-anchor"), "middle");
  // With y given alone, at the radius of y, 40, in the middle of the angles.
  const point = polarShapes(data, channels, (flow) => flow.add(cm.circle, {y: "y", r: 3}));
  const p = [100 + 40 * Math.SQRT1_2, 100 - 40 * Math.SQRT1_2].map((v) => Math.round(v * 100) / 100);
  assert.deepStrictEqual(attrs(point, "circle", ["cx", "cy"]), [p]);
});

test("cm.ellipse in cm.polar fits its wedge like a circle, and keeps a radius given along a point", () => {
  // A wedge from t 0 to 1 and from a radius of 40 to 80: its middle is at 45° and 60, and a circle
  // fits it with a radius of 20, half its radii.
  const data = [{t: 0, t1: 1, v: 4, v1: 8}];
  const channels = {x: "t", x1: "t1", y: "v", y1: "v1"};
  const m = [100 + 60 * Math.SQRT1_2, 100 - 60 * Math.SQRT1_2].map((v) => Math.round(v * 100) / 100);
  const node = polarShapes(data, channels, (flow) => flow.add(cm.ellipse));
  assert.deepStrictEqual(attrs(node, "ellipse", ["cx", "cy", "rx", "ry"]), [[...m, 20, 20]]);
  // With one radius, the other is the half of its side, as in a plane: the arc, a quarter turn at 60.
  const tall = polarShapes(data, channels, (flow) => flow.add(cm.ellipse, {ry: 8}));
  assert.deepStrictEqual(attrs(tall, "ellipse", ["rx", "ry"]), [[Math.round(Math.PI * 15 * 100) / 100, 8]]);
  const wide = polarShapes(data, channels, (flow) => flow.add(cm.ellipse, {rx: 30}));
  assert.deepStrictEqual(attrs(wide, "ellipse", ["rx", "ry"]), [[30, 20]]);
  // With y given alone and rx, ry is rx, as in a plane.
  const point = polarShapes(data, channels, (flow) => flow.add(cm.ellipse, {y: "y", rx: 5}));
  assert.deepStrictEqual(attrs(point, "ellipse", ["rx", "ry"]), [[5, 5]]);
});

test("cm.arc in cm.polar is centered in the wedge of its rows, like a circle", () => {
  const data = [{t: 0, t1: 1, v: 4, v1: 8}];
  const channels = {x: "t", x1: "t1", y: "v", y1: "v1"};
  const node = polarShapes(data, channels, (flow) => flow.add(cm.arc, {r: 5, startAngle: 0, endAngle: Math.PI}));
  const m = [100 + 60 * Math.SQRT1_2, 100 - 60 * Math.SQRT1_2].map((v) => Math.round(v * 100) / 100);
  const translate = node.querySelector("path").closest("[transform]").getAttribute("transform");
  const [x, y] = translate.match(/-?[\d.]+/g).map((v) => Math.round(+v * 100) / 100);
  assert.deepStrictEqual([x, y], m);
  // Its radius and angles are its own: a half circle of radius 5, from 12 to 6 o'clock.
  assert.strictEqual(node.querySelector("path").getAttribute("d"), "M0,-5A5,5,0,1,1,0,5L0,0Z");
});

test("cm.circle in cm.polar draws the rows that pass its filter, at their points", () => {
  const node = polarShapes(
    [
      {t: 1, v: 5},
      {t: 2, v: 8},
    ],
    {x: "t", y: "v"},
    (flow) => flow.add(cm.circle, {r: 3, filter: (d) => d.datum.t === 2}),
  );
  assert.deepStrictEqual(attrs(node, "circle", ["cx", "cy"]), [[100, 180]]);
});

test("the shapes that place the rows of cm.polar themselves receive their angles and radii", () => {
  const seen = [];
  const renderer = cm.svg({width: 200, height: 200});
  const root = cm.flow().renderer(renderer);
  const flow = root
    .data([{t: 1, v: 5}])
    .transform(cm.encode, {x: "t", y: "v"})
    .transform(cm.polar, {margin: 0, x: {domain: [0, 4]}, y: {domain: [0, 10], type: "linear"}});
  // A composite, such as a tip, receives the angle and the radius.
  flow.add((flow, value) => seen.push([value.x[0], value.y[0]]));
  flow.add(cm.lineRadial);
  root.render();
  assertInDelta(seen[0][0], Math.PI / 2);
  assertInDelta(seen[0][1], 50);
  // The radial line is drawn around the center, not at the projected point: a path from 150, 100.
  assert.match(renderer.node().querySelector("path").getAttribute("d"), /^M50,0/);
});

test("cm.circle in cm.polar enters and exits from the points of its states, such as the center for a radius of 0", () => {
  vi.useFakeTimers();
  const renderer = cm.svg({width: 200, height: 200});
  const root = cm.flow({transition: {duration: 1000, ease: "linear"}}).renderer(renderer);
  const draw = (data) => {
    root
      .data(data)
      .transform(cm.encode, {x: "t", y: "v", key: "t"})
      .transform(cm.polar, {margin: 0, x: {domain: [0, 4]}, y: {domain: [0, 10], type: "linear"}})
      .add(cm.circle, {r: 3, enter: {y: 0}});
    root.render();
  };
  draw([{t: 1, v: 5}]);
  vi.advanceTimersByTime(2000);
  // A circle at t 2, 6 o'clock, at a radius of 80, enters from the center.
  draw([
    {t: 1, v: 5},
    {t: 2, v: 8},
  ]);
  vi.advanceTimersByTime(1);
  const entering = Array.from(renderer.node().querySelectorAll("circle"), (c) => [
    +c.getAttribute("cx"),
    +c.getAttribute("cy"),
  ]);
  vi.useRealTimers();
  const [x, y] = entering[1];
  assert.ok(Math.abs(x - 100) < 1 && Math.abs(y - 100) < 1, `${x}, ${y}`);
});

// The points of the polygons drawn, rounded.
const pointsOf = (node) =>
  Array.from(node.querySelectorAll("polygon"), (p) =>
    p
      .getAttribute("points")
      .split(" ")
      .map((point) => point.split(",").map((v) => Math.round(+v))),
  );

test("cm.triangle in cm.polar projects its three vertices, from x and y, x1 and y1, and x2 and y2", () => {
  // At 12, 3 and 6 o'clock, at radii of 50: x2 and y2 aren't scaled, so they're given in radians and
  // pixels.
  const node = polarShapes([{t: 0, t1: 1, v: 5}], {x: "t", y: "v", x1: "t1", y1: "v"}, (flow) =>
    flow.add(cm.triangle, {x2: () => Math.PI, y2: () => 50, fill: "black"}),
  );
  assert.deepStrictEqual(pointsOf(node), [
    [
      [100, 50],
      [150, 100],
      [100, 150],
    ],
  ]);
});

test("cm.polygon in cm.polar projects the vertices of each row", () => {
  const node = polarShapes([{v: 5}], {y: "v"}, (flow) =>
    flow.add(cm.polygon, {x: () => [0, Math.PI / 2, Math.PI], y: () => [50, 50, 50], fill: "black"}),
  );
  assert.deepStrictEqual(pointsOf(node), [
    [
      [100, 50],
      [150, 100],
      [100, 150],
    ],
  ]);
});

test("cm.circle without r in cm.polar fits the wedge of its row, as it fits its box in a plane", () => {
  // A pie, whose wedges span the radius, from 0 to 100: a quarter, whose arc at its middle radius, 50,
  // is 78.54, and the rest.
  const renderer = cm.svg({width: 200, height: 200});
  const root = cm.flow().renderer(renderer);
  root
    .data([{v: 1}, {v: 3}])
    .transform(cm.encode, {x: "v"})
    .transform(cm.stackX)
    .transform(cm.polar, {margin: 0})
    .add(cm.circle);
  root.render();
  const radii = Array.from(renderer.node().querySelectorAll("circle"), (c) => +c.getAttribute("r"));
  assertInDelta(radii[0], (Math.PI / 2) * 25);
  assertInDelta(radii[1], 50);
});

test("cm.lineY and cm.areaY in cm.polar are left alone, as they're cm.lineRadial and cm.areaRadial there", () => {
  for (const shape of [cm.lineY, cm.areaY]) {
    const renderer = cm.svg({width: 200, height: 200});
    const root = cm.flow().renderer(renderer);
    root
      .data([
        {t: 1, v: 5},
        {t: 2, v: 5},
      ])
      .transform(cm.encode, {x: "t", y: "v", y1: () => 0})
      .transform(cm.polar, {margin: 0, x: {domain: [0, 4]}, y: {domain: [0, 10], type: "linear"}})
      .add(shape, {stroke: "black"});
    root.render();
    // Their paths start at the angle of the first row, π / 2, as they read it, not at its point.
    assert.match(renderer.node().querySelector("path").getAttribute("d"), /^M1\.57/);
  }
});

test("cm.polar() nested in the cells of a chart without a height asks them to be as tall as a continuous position", () => {
  const heightOf = (weeks) => {
    const renderer = cm.svg({width: 400});
    const root = cm.flow().renderer(renderer);
    root
      .data(Array.from({length: weeks}, (_, week) => ({week, slices: [1, 2, 3]})))
      .transform(cm.encode, {y: "week"})
      .transform(cm.spreadY)
      .transform(cm.plane)
      .append(cm.g)
      .data((d) => d.slices)
      .transform(cm.encode, {x: (d) => d})
      .transform(cm.stackX)
      .transform(cm.polar)
      .add(cm.wedge);
    root.render();
    return renderer._props.height;
  };
  assert.strictEqual(heightOf(4) - heightOf(3), 140);
});

test("cm.polar spreads categories of angles at points around the circle, the last a step before the first", () => {
  const {value} = polared(["a", "b", "c", "d"], {x: (d) => d, y: () => 1});
  assertAllInDelta(value.x, [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]);
});

test("cm.lineRadial and cm.areaRadial in cm.polar are straight between categories of angles at points", () => {
  const draw = (shape, options) => {
    const renderer = cm.svg({width: 200, height: 200});
    const root = cm.flow().renderer(renderer);
    root
      .data(["a", "b", "c", "d"])
      .transform(cm.encode, {x: (d) => d, y: () => 1})
      .transform(cm.polar, {margin: 0, y: {domain: [0, 1], type: "linear"}})
      .add(shape, {curve: "linear-closed", ...options});
    root.render();
    return renderer.node().querySelector("path").getAttribute("d");
  };
  // A square through 12, 3, 6 and 9 o'clock, at a radius of 100, around the center.
  assert.strictEqual(draw(cm.lineRadial), "M0,-100L100,0L0,100L-100,0Z");
  assert.strictEqual(draw(cm.areaRadial, {y1: () => 0}), "M0,-100L100,0L0,100L-100,0ZM0,0L0,0L0,0L0,0Z");
});

test("cm.lineRadial in cm.polar follows the circle between continuous angles", () => {
  const renderer = cm.svg({width: 200, height: 200});
  const root = cm.flow().renderer(renderer);
  root
    .data([0, 1])
    .transform(cm.encode, {x: (d) => d, y: () => 1})
    .transform(cm.polar, {margin: 0, x: {domain: [0, 4]}, y: {domain: [0, 1], type: "linear"}})
    .add(cm.lineRadial);
  root.render();
  // A quarter of the circle, in steps of at most 0.02 radians.
  const d = renderer.node().querySelector("path").getAttribute("d");
  assert.ok(d.split("L").length > 70, d);
});

test("cm.polar spreads categories at points only around a single turn, over any other span as it is", () => {
  const over = (endAngle) => polared(["a", "b", "c", "d"], {x: (d) => d, y: () => 1}, [], {endAngle}).value.x;
  for (const endAngle of [2 * Math.PI + 0.2, 4 * Math.PI]) {
    assertAllInDelta(
      over(endAngle),
      [0, 1, 2, 3].map((i) => (endAngle * i) / 3),
    );
  }
});

test("cm.polar draws the angle axis of reversed categories at points with all of them, the first at the end of the turn", () => {
  const renderer = cm.svg({width: 200, height: 200});
  cm.flow()
    .renderer(renderer)
    .data(["A", "B", "C", "D"])
    .transform(cm.encode, {x: (d) => d, y: () => 1})
    .transform(cm.polar, {x: {reverse: true, axis: "outer", grid: true}})
    .add(cm.lineRadial, {curve: "linear-closed"})
    .render();
  const labels = Array.from(renderer.node().querySelectorAll("text"), (t) => t.textContent);
  assert.deepStrictEqual(labels.filter((t) => /^[A-D]$/.test(t)).sort(), ["A", "B", "C", "D"]);
});

test("cm.polar({y: {by: 'x'}}) gives each spoke its own radius, from zero, and an axis along it", () => {
  const renderer = cm.svg({width: 200, height: 200});
  const root = cm.flow().renderer(renderer);
  const values = [];
  const shape = Object.assign((renderer, I, value) => values.push(value), {builtin: true});
  root
    .data([
      {a: 2, b: 200},
      {a: 4, b: 400},
    ])
    .transform(cm.fold, {x: ["a", "b"]})
    .transform(cm.polar, {margin: 0, y: {by: "x", axis: true}})
    .add(shape);
  root.render();
  // a at 12 o'clock and b at 6, each over its own radius from 0: 2 of [0, 4] and 200 of [0, 400]
  // halfway out, 4 and 400 at the edge of the disc, projected to the screen.
  const [{x, y}] = values;
  assertAllInDelta(x, [100, 100, 100, 100]);
  assertAllInDelta(y, [50, 0, 150, 200]);
  // An axis along each spoke, and rings evenly spaced, 4 by default, for the eye rather than values.
  const labels = Array.from(renderer.node().querySelectorAll("text"), (t) => t.textContent);
  assert.ok(labels.includes("1") && labels.includes("100"), labels.join());
  const radii = Array.from(
    renderer.node().querySelectorAll('path[d*="A"]'),
    (p) => +/^M([\d.]+)/.exec(p.getAttribute("d"))[1],
  );
  assertAllInDelta(radii, [25, 50, 75, 100]);
});

function radarAxes(options, size = 200) {
  const renderer = cm.svg({width: size, height: size});
  const root = cm.flow().renderer(renderer);
  const values = [];
  const shape = Object.assign((renderer, I, value) => values.push(value), {builtin: true});
  root
    .data([
      {a: 2, b: 200, c: 20000, d: 2e12},
      {a: 4, b: 400, c: 40000, d: 4e12},
    ])
    .transform(cm.fold, {x: ["a", "b", "c", "d"]})
    .transform(cm.polar, options)
    .add(shape);
  root.render();
  return {value: values[0], node: renderer.node()};
}

test("cm.polar({y: {by: 'x', rings}}) draws as many rings as given, apart from the ticks", () => {
  const {node} = radarAxes({margin: 0, y: {by: "x", axis: true, ticks: 2, rings: 3}});
  const radii = Array.from(node.querySelectorAll('path[d*="A"]'), (p) => +/^M([\d.]+)/.exec(p.getAttribute("d"))[1]);
  assertAllInDelta(radii, [100 / 3, 200 / 3, 100]);
});

test("cm.polar({y: {by: 'x'}}) maps the transformed radii of each spoke once", () => {
  // Doubled once, a's values are 4 and 8, of [0, 8], halfway out and at the edge, at 12 o'clock.
  const {value} = radarAxes({margin: 0, y: {by: "x", transform: (v) => v * 2}});
  assertAllInDelta(value.y.slice(0, 2), [50, 0]);
});

test("cm.polar({y: {by: 'x'}}) draws a line along each spoke, unless the grid of the angle draws them", () => {
  const spines = (x) => {
    const {node} = radarAxes({margin: 0, x, y: {by: "x", axis: true}});
    return Array.from(node.querySelectorAll("line")).filter((l) => l.getAttribute("stroke-opacity") === "0.3").length;
  };
  assert.strictEqual(spines({}), 4);
  assert.strictEqual(spines({axis: "outer", grid: true}), 0);
});

test("cm.polar({y: {by: 'x'}}) draws the labels of the spokes over a halo", () => {
  const {node} = radarAxes({margin: 0, y: {by: "x", axis: true}});
  const halos = Array.from(node.querySelectorAll('text[stroke="white"]'), (t) => t.textContent);
  assert.ok(halos.includes("40,000"), halos.join());
});

test("cm.polar({y: {by: 'x'}}) leaves room for the labels of the spokes past the disc", () => {
  // The labels of b, at 3 o'clock, and of d, at 9, are centered below and above their spokes, the
  // last ones at the edge of the disc, half past it, such as 4,000,000,000,000: within the chart.
  const {node} = radarAxes({y: {by: "x", axis: true}}, 400);
  const centered = Array.from(node.querySelectorAll('text[text-anchor="middle"]'));
  assert.ok(centered.length > 0);
  for (const t of centered) {
    const [x, w] = [+t.getAttribute("x"), t.textContent.length * 5.5];
    assert.ok(x - w / 2 >= 0 && x + w / 2 <= 400, `${t.textContent} at ${x}`);
  }
});

test("cm.polar colors its axes by the color of their scales, not their grid", () => {
  const {node} = radarAxes({margin: 0, x: {axis: "outer", color: "blue"}, y: {by: "x", axis: true, color: "red"}});
  assert.ok(node.querySelectorAll('line[stroke="red"]').length > 0);
  assert.ok(node.querySelectorAll('text[fill="red"]').length > 0);
  assert.ok(node.querySelectorAll('line[stroke="blue"]').length > 0);
  assert.ok(node.querySelectorAll('text[fill="blue"]').length > 0);
  assert.strictEqual(node.querySelectorAll('path[stroke="red"]').length, 0);
});

test("cm.polar draws the rings of its radius axis along the arc of a frame of less than a turn", () => {
  const renderer = cm.svg({width: 200, height: 200});
  cm.flow()
    .renderer(renderer)
    .data([1, 2, 3, 4])
    .transform(cm.encode, {x: (d) => d, y: (d) => d})
    .transform(cm.polar, {margin: 0, startAngle: -Math.PI / 2, endAngle: Math.PI / 2, y: {axis: true}})
    .add(cm.circle)
    .render();
  const rings = Array.from(renderer.node().querySelectorAll("path"), (p) => p.getAttribute("d")).filter((d) =>
    d.includes("A"),
  );
  assert.ok(rings.length > 0);
  // Each ring is one arc, from 9 o'clock to 3 o'clock, clockwise through 12, the half of the frame,
  // not a whole circle: a half turn, so the large-arc flag doesn't choose the side, the sweep does.
  for (const d of rings) {
    const [x0, y0, r, , , large, sweep, x1, y1] = d.match(/-?[\d.e-]+/g).map(Number);
    assertAllInDelta([x0, y0, x1, y1], [-r, 0, r, 0]);
    assert.deepStrictEqual([large, sweep], [0, 1], d);
  }
});

test("cm.polar throws for an axis on a side it doesn't have, and takes radial scales", () => {
  const chart = (options) => {
    const root = cm.flow().renderer(cm.svg({width: 200, height: 200}));
    root
      .data([1, 2])
      .transform(cm.encode, {x: (d) => d, y: (d) => d})
      .transform(cm.polar, options)
      .add(cm.circle);
    root.render();
  };
  assert.throws(() => chart({x: {axis: "left"}}), /invalid axis: left/);
  assert.throws(() => chart({y: {axis: "left"}}), /invalid axis: left/);
  chart({x: {axis: "outer"}, y: {axis: "both", type: "radial"}});
});
