# Charming

**A nested, data-driven flow as one model for composition, animation and interaction.**

Charming is a JavaScript library for visualization. A chart is a _flow_: data goes through transforms into shapes. A flow can start again in each row of another, so flows nest into a tree. Charming keeps that tree lazy: building records it, and rendering evaluates it, again, whenever the data or a signal it reads changes.

This note asks how far that one idea goes. Grammars such as [Vega-Lite](https://vega.github.io/vega-lite/) give composition, animation and interaction an operator each. In Charming they all come from the flow: composition is nesting, animation is the difference between two renders of the same flow, and interaction is a value that a flow reads. Each section below is one claim and one live example, compared with the closest prior work. The [examples](/examples/) show more.

## 1. A chart is a flow

Data, encoding, transforms, coordinates, shapes, read top to bottom. Plot's stacked histogram:

```js eval t=example
const athletes = await d3.csv("/data/athletes.csv", d3.autoType);
const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(athletes)
  .transform(cm.encode, {x: "weight", fill: "sex"})
  .transform(cm.binX, {y: "count"})
  .transform(cm.stackY)
  .transform(cm.plane, {y: {grid: true}})
  .add(cm.rect, cm.insetX(0.5))
  .add(cm.annotate(cm.link), {y: 0});

root.render();
document.body.append(renderer.node());
```

[Observable Plot](https://observablehq.com/plot/) says the same thing as concisely, and Charming borrows its defaults: transforms, scales, margins and axes.

```js
Plot.plot({
  y: {grid: true},
  marks: [Plot.rectY(olympians, Plot.binX({y: "count"}, {x: "weight", fill: "sex"})), Plot.ruleY([0])],
});
```

The difference is what the flow allows next. A Plot mark is a leaf. A Charming flow can continue into another flow, and that's the rest of this note.

## 2. Nesting is the composition primitive

`.append(cm.g).data(fn)` starts a flow in each row of a chart, with that row's data. The inner flow is a whole chart, with its own encoding, scales and coordinates, drawn in its row's box. Here each lake at its location is a pie of its catch:

```js eval t=example
const lakes = await d3.csv("/data/seafood-locations.csv", d3.autoType);
const seafood = await d3.csv("/data/seafood.csv", d3.autoType);
const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(lakes)
  .transform(cm.encode, {x: "x", y: "y"})
  .transform(cm.plane, {margin: 40, marginLeft: 60})
  .append(cm.g)
  .data((lake) => seafood.filter((d) => d.lake === lake.lake))
  .transform(cm.encode, {x: "count", fill: "species"})
  .transform(cm.stackX)
  .transform(cm.polar, {width: 40, height: 40, resolve: {x: "independent"}})
  .add(cm.arc, {stroke: "white"});

root.render();
document.body.append(renderer.node());
```

This follows [GoFish](https://gofish.graphics/) (Pollock & Satyanarayan), whose graphical operators nest recursively, and whose spread and stack Charming adopts as `cm.spreadX` and `cm.stackY`. GoFish writes the same chart as a chart nested as a mark, which joins the lake's catch:

```ts
chart(catchLocationsArray, {w: 400, h: 400})
  .flow(scatter({by: "lake", x: "x", y: "y"}))
  .mark(
    chart({coord: Coord.clock()})
      .flow(join(seafood, {on: "lake"}), stack({by: "species", dir: "x", h: 20}))
      .mark(rect({w: "count", fill: "species"})),
  )
  .render(container);
```

In Charming, the parent's coordinates decide the layout: bands make facets, points make glyphs, and polar bands make a ring of charts. The same operator, applied three times, gives the [Titanic mosaic](/examples/titanic-mosaic), and gives [bars around a circle](/examples/facet-circle) and a [calendar of pies](/examples/calendar-pies). What nesting adds beyond GoFish is that the nested tree is also what animates (§5) and reacts (§6).

## 3. Layers share scales

`flow.branch` splits a flow into layers and joins them again, so that the next transform sees all of them. Vega-Lite's dual axis: the layers share x, and each has its own y, named for its scale.

```js eval t=example
const seattle = await d3.csv("/data/seattle-weather.csv", d3.autoType);
const month = (d) => new Date(Date.UTC(2000, d.date.getUTCMonth()));
const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

const [temperature, precipitation] = root
  .data(seattle)
  .branch(
    (flow) =>
      flow
        .transform(cm.encode, {x: month, y: {value: "temp_max", scale: "temperature"}, y1: "temp_min"})
        .transform(cm.groupX, {y: "mean", y1: "mean"}),
    (flow) =>
      flow
        .transform(cm.encode, {x: month, y: {value: "precipitation", scale: "precipitation"}})
        .transform(cm.groupX, {y: "mean"}),
  )
  .transform(cm.plane, {
    x: {label: null, tickFormat: d3.utcFormat("%b")},
    temperature: {label: "Avg. Temperature (°C)"},
    precipitation: {label: "Precipitation (inches)", axis: "right"},
  });
temperature.add(cm.areaY, {fill: "#85C5A6", fillOpacity: 0.3});
precipitation.add(cm.lineY, {stroke: "#85A9C5", strokeWidth: 2, curve: "monotone-x"});

root.render();
document.body.append(renderer.node());
```

[Vega-Lite's spec](https://vega.github.io/vega-lite/examples/layer_dual_axis.html), abridged, makes this a `layer` with independent y scales:

```json
{
  "encoding": {"x": {"timeUnit": "month", "field": "date", "axis": {"format": "%b", "title": null}}},
  "layer": [
    {"mark": "area", "encoding": {"y": {"aggregate": "average", "field": "temp_max"}, "y2": {"aggregate": "average", "field": "temp_min"}}},
    {"mark": "line", "encoding": {"y": {"aggregate": "average", "field": "precipitation"}}}
  ],
  "resolve": {"scale": {"y": "independent"}}
}
```

The semantics are Vega-Lite's: scales resolve as shared or independent. Vega-Lite reaches them through four operators: layer, concat, facet and repeat. Charming uses two: `branch` for layers, and nesting for everything placed side by side. A [jointplot](/examples/marginal-histogram) is a 2 × 2 grid of nested charts with shared scales, and a [scatterplot matrix](/examples/scatterplot-matrix) is a grid of nested charts with scales by category.

## 4. A chart is a mark

`cm.mark` turns a flow into a shape. Below, `barY` brings its own data and encoding, and draws a whole bar chart. Appending it to the bands of another chart gives small multiples, and what's appended to `barY` itself goes into its chart, in its scales.

```js eval t=example
const sales = await d3.csv("/data/sales.csv", d3.autoType);
const markets = d3.groups(sales, (d) => d.market).map(([market, rows]) => ({market, rows}));

const barY = cm.mark((flow, value, {group, options: {data, encode, plane, ...style}}) =>
  flow
    .data((i) => (typeof data === "function" ? data(group[i]) : data))
    .transform(cm.encode, encode)
    .transform(cm.spreadX)
    .transform(cm.stackY)
    .transform(cm.plane, plane)
    .add(cm.rect, style),
);

const renderer = cm.svg({height: 300});
const root = cm.flow().renderer(renderer);

root
  .data(markets)
  .transform(cm.encode, {x: "market"})
  .transform(cm.spreadX)
  .transform(cm.plane, {width: "auto", x: {tickSize: 0}})
  .append(barY, {
    data: (d) => d.rows,
    encode: {x: "segment", y: "value", fill: "segment"},
    plane: {x: {axis: null}, y: {axis: "left"}, fill: {legend: true}},
  });

root.render();
document.body.append(renderer.node());
```

Vega-Lite's marks are a fixed set, and specs are reused by generating JSON in the host language. In Charming, a chart and a mark are the same kind of thing, so a library of charts is a library of marks.

## 5. Animation is the same flow, rendered twice

With `cm.flow({transition})`, each render animates from the scene before it: shapes match by `key`, enter and exit. The same chart drawn as two `cm.keyframe`s plays as a sequence. The bars below are keyed by gender, and the points are grouped by it (`groupKey`), so each bar splits into one piece per person, and the pieces move to their points:

```js eval t=example
const people = await d3.json("/data/people.json");
const renderer = cm.svg({width: 640, height: 480});
const root = cm.flow({transition: {duration: 1000, direction: "alternate", iterations: 4}}).renderer(renderer);

function draw() {
  root
    .append(cm.keyframe)
    .data(people)
    .transform(cm.encode, {x: "gender", y: "weight", fill: "gender", key: "gender"})
    .transform(cm.groupX, {y: "mean"})
    .transform(cm.spreadX)
    .transform(cm.plane)
    .add(cm.rect);
  root
    .append(cm.keyframe)
    .data(people)
    .transform(cm.encode, {x: "height", y: "weight", fill: "gender", groupKey: "gender"})
    .transform(cm.plane)
    .add(cm.circle, {r: 3, fillOpacity: 0.7});
}

(function play() {
  draw();
  root.render();
  root.finished().then(() => setTimeout(play, 1000));
})();

document.body.append(renderer.node());
```

[Animated Vega-Lite](https://vis.csail.mit.edu/pubs/animated-vega-lite/) (Zong, Pollock, Wootton & Satyanarayan) adds time as an encoding channel and tweens the marks that share a `key` across keyframes. It also adds timer-driven selections, so animation and interaction become one family of time-varying data queries. Charming takes the opposite route to the same unification:
- **No time channel:** animation is a diff of scenes, so any change to a flow animates, whether it comes from new data, a signal, a brush or a keyframe.
- **Timing is encoded:** delays and durations are channels with a scale of their own. [`cm.stackEnter`](/examples/nightingale-entrance) stacks them, as it stacks bars.
- **One to many:** matching a `key` to a `groupKey` makes one-to-many morphs like the one above.

More: [bar chart race](/examples/bar-chart-race), [bubble sort](/examples/bubble-sort), [shape morph](/examples/shape-morph).

## 6. Interaction is data

A selection is a value, `cm.selection`. Interactors such as `cm.brushX`, `cm.nearestX` and `cm.toggle` set its clauses. Flows read it in plain code, here in `.data`, and rendering again re-runs what read it. Brush a histogram to filter the other two:

```js eval t=example
const days = await d3.csv("/data/seattle-weather.csv", d3.autoType);
const brush = cm.selection({resolve: "intersect"});

function histogram(field) {
  const renderer = cm.svg({width: 640, height: 160});
  const root = cm.flow({transition: {duration: 250}}).renderer(renderer);
  root
    .data(() => [
      ...days.map((d) => ({...d, layer: "all"})),
      ...days
        .filter((d) => brush.test({datum: d}, {except: field, empty: true}))
        .map((d) => ({...d, layer: "selected"})),
    ])
    .transform(cm.encode, {x: field, fill: "layer"})
    .transform(cm.binX, {y: "count", thresholds: 20})
    .transform(cm.plane, {y: {grid: true}, fill: {domain: ["all", "selected"], range: ["#ddd", "steelblue"]}})
    .add(cm.rect, cm.insetX(0.5))
    .add(cm.brushX, {as: brush, source: field});
  root.render();
  return renderer.node();
}

document.body.append(...["precipitation", "temp_max", "wind"].map(histogram));
```

In [Vega-Lite](https://vega.github.io/vega-lite/examples/interactive_layered_crossfilter.html), the brush is a parameter, and a layer filters by it:

```json
{
  "repeat": {"column": ["distance", "delay", "time"]},
  "spec": {
    "layer": [
      {"params": [{"name": "brush", "select": {"type": "interval", "encodings": ["x"]}}],
       "mark": "bar", "encoding": {"x": {"field": {"repeat": "column"}, "bin": {"maxbins": 20}}, "y": {"aggregate": "count"}, "color": {"value": "#ddd"}}},
      {"transform": [{"filter": {"param": "brush"}}],
       "mark": "bar", "encoding": {"x": {"field": {"repeat": "column"}, "bin": {"maxbins": 20}}, "y": {"aggregate": "count"}}}
    ]
  }
}
```

Selections and their predicates come from Vega-Lite, and the clauses resolved by intersection resemble [Mosaic](https://idl.uw.edu/mosaic/)'s Selection. Charming differs in two ways:
- **The predicate is ordinary code** inside the flow, so it can drive anything a flow computes: which rows, which bins, which charts.
- **Interaction animates for free:** because rendering diffs scenes, the bars above grow and shrink to their new counts, with no extra code.

More: [brushable scatterplot matrix](/examples/brushable-scatterplot-matrix), [focus + context](/examples/focus-context), [legend filter](/examples/legend-filter).

## 7. One flow, four renderers

The flow doesn't know how it's drawn. The histogram of §1 on a canvas only swaps the renderer:

```js eval t=example
const athletes = await d3.csv("/data/athletes.csv", d3.autoType);
const renderer = cm.canvas({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(athletes)
  .transform(cm.encode, {x: "weight", fill: "sex"})
  .transform(cm.binX, {y: "count"})
  .transform(cm.stackY)
  .transform(cm.plane, {y: {grid: true}})
  .add(cm.rect, cm.insetX(0.5))
  .add(cm.annotate(cm.link), {y: 0});

root.render();
document.body.append(renderer.node());
```

The renderers:
- **SVG and Canvas** draw charts, with transitions and interaction. Vega has SVG and Canvas renderers too.
- **WebGL** draws [many shapes at once](/examples/webgl-circles), and can compute attributes on the GPU with `cm.glsl`.
- **Terminal** draws [characters in cells](/examples/terminal-bars).

The same flows that draw charts also draw generative art: Charming began as a creative-coding library.

## 8. Small, and fast enough

Lines of source code, excluding tests, comments and generated files:

| Library | Lines of code |
| --- | --- |
| Charming: core, vis and the four renderers | ~9.9k |
| Observable Plot | ~13.0k |
| Vega-Lite + Vega | ~25.1k + ~27.8k |

The scopes differ, and the comparison is rough:
- Plot has many more marks and transforms.
- Vega includes an expression language, an incremental dataflow runtime and geography.
- Charming's vis layer is about 5.2k lines.

The point is that composition, animation and interaction don't need a lot of separate code once they share one model.

The cost of re-running a flow stays interactive. Below are the median milliseconds per update in Chrome, for the same charts in both libraries; lower is better:

| Benchmark | Charming | Vega-Lite |
| --- | --- | --- |
| Scatterplot matrix, brushing | 4.4 | 4.1 |
| Multiple lines, hovering | 2.8 | 6.8 |
| Stacked columns, legend clicks | 0.5 | 0.3 |
| Crossfilter, brushing | 2.7 | 0.6 |
| Crossfilter on 10× the data | 18.7 | 1.9 |

Charming redraws only the shapes that changed, but it re-runs every step that read the selection. Vega's dataflow updates only the changed tuples, which wins on larger data (§9).

## 9. Limits and open questions

**Limits:**
- **Large data:** Charming re-runs the steps of a flow, not individual tuples. Vega's incremental dataflow is about 10× faster on the crossfilter with 10× the data. Large data probably belongs in a query engine like Mosaic, rather than in incremental transforms.
- **Portability:** a flow is a JavaScript program, not a JSON spec. It can't be generated, stored or edited by tools the way Vega-Lite specs are.
- **Accessibility:** not addressed yet. Nested flows are a structure that screen-reader navigation could follow, as in [Olli](https://mitvis.github.io/olli/), but we haven't tried it.
- **Coverage:** fewer marks and transforms than Plot; no geography yet.

**Open questions:**
- **Compiling:** because the tree is lazy, the whole program is known before it runs. Can the data steps compile to a query engine such as Mosaic and DuckDB, and the shape steps to the GPU?
- **Animation:** what is a good grammar of animation when animation is a scene diff, so that timing can be designed rather than defaulted?
- **Evaluation:** how do these trade-offs compare for authors? This is open; the examples here reproduce charts from Vega-Lite, Plot, D3 and GoFish, but that shows expressiveness, not usability.

---

Charming is by [Bairui Su](https://bairui.dev). Browse the [examples](/examples/) or read the [docs](/docs/introduction).
