# Data Transforms

Data transforms go between [_cm_.encode](/docs/vis/encode#cm-encode) and the [coordinate system](/docs/vis/coordinates). They read the encoded channels and rewrite the rows: grouping and binning reduce them, stacking and spreading place them in data space, and folding and units make new rows. They are adapted from [Observable Plot](https://observablehq.com/plot/)'s transforms, with spreads and units after [G2](https://g2.antv.antgroup.com/) and [GoFish](https://gofish.graphics/). Each throws "missing channel: x" (or the channel it needs) if no row binds it.

```js eval t=example
const athletes = await d3.csv("/data/athletes.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(athletes)
  .transform(cm.encode, {x: "weight", fill: "sex"})
  .transform(cm.binX, {y: "count"})
  .transform(cm.stackY)
  .transform(cm.plane, {y: {grid: true}, fill: {legend: true}})
  .add(cm.rect, cm.insetX(0.5))
  .add(cm.annotate(cm.link), {y: 0});

root.render();
document.body.append(renderer.node());
```

## _cm_.groupX(_[outputs]_) {#cm-groupx}

Groups the rows by _x_ and by series, the first of _z_, _fill_ and _stroke_ that isn't an output, and turns each group into one row. _outputs_ maps a channel to its reducer and defaults to `{y: "count"}`, such as the bars of a bar chart of counts. A reducer is a name, case-insensitive, or a function:

- _count_: the number of rows of the group;
- _sum_, _mean_, _median_, _min_, _max_: of the values of the channel of the same name;
- _first_, _last_: the value of the first or last row;
- a function, given the values of the channel, or the rows of the group if the channel isn't bound.

A named reducer other than _count_ needs its channel, such as `{y: "sum"}` needs _y_. The groups keep their order of first appearance. The channels grouped by keep their values, and others are dropped. The datum of a new row is the array of its group's rows, and a count is labeled "Frequency". _key_ and _groupKey_ are kept if every row of the group shares them. The channel grouped by can't be an output.

```js
flow
  .transform(cm.encode, {x: "species"})
  .transform(cm.groupX, {y: "count"})
  .transform(cm.spreadX);
```

## _cm_.groupY(_[outputs]_) {#cm-groupy}

Like [_cm_.groupX](#cm-groupx), but groups by _y_, with outputs `{x: "count"}` by default.

## _cm_.group(_[outputs]_) {#cm-group}

Like [_cm_.groupX](#cm-groupx), but groups by _x_ and _y_, with outputs `{fill: "count"}` by default, such as the cells of a heatmap.

## _cm_.binX(_[options]_) {#cm-binx}

Bins the rows on _x_, and groups them by _y_, if it's bound and isn't an output, and by series. Each non-empty bin becomes one row, whose _x_ and _x1_ are the bin's lower and upper edges. The other options are outputs, reduced as in [_cm_.groupX](#cm-groupx), `{y: "count"}` by default, such as the bars of a histogram. An output on a position gets a baseline of 0 in its pair, such as _y1_, so bars span from 0; [_cm_.stackY](#cm-stacky) replaces both. The edges are shared by all groups of the flow, so that facets compare.

- _thresholds_: the bins, `"auto"` by default, Scott's rule with at most 200 bins; `"scott"`, `"sturges"`, `"freedman-diaconis"`, a count, an array of thresholds or a d3 threshold function. An unknown name throws "unknown thresholds".
- _interval_: the width of the bins, starting at its multiples, instead of thresholds.

## _cm_.binY(_[options]_) {#cm-biny}

Like [_cm_.binX](#cm-binx), but bins on _y_, with outputs `{x: "count"}` by default.

## _cm_.bin(_[options]_) {#cm-bin}

Like [_cm_.binX](#cm-binx), but bins on _x_ and _y_, with outputs `{fill: "count"}` by default, such as the cells of a binned heatmap.

## _cm_.stackY(_[options]_) {#cm-stacky}

Stacks _y_: the rows of each _x_ are stacked in order, one running sum for negative values and one for the others, and each row spans from _y1_, its base, to _y_, its top, such as stacked columns or stacked areas. Rows without a value are skipped.

If _y_ has bands, from an earlier [_cm_.spreadY](#cm-spready), the bands are split among the series instead, so that they sit side by side: a stack after a spread on the same position is a **grouped** chart. A series missing from a band keeps its slot.

- _order_: the order of the series in each stack. By default, the input order, or the order of the series recorded by an earlier transform. `"value"`, `"z"`, `"sum"`, `"appearance"`, `"inside-out"`, any of them prefixed with `-` to descend, the name of a bound channel, or an array of the series, which also becomes the domain of the series, so that colors follow it. `null` keeps the input order.
- _reverse_: reverses the order, false by default.
- _offset_: `"normalize"` (or `"expand"`) rescales each stack to [0, 1]; `"center"` (or `"silhouette"`) aligns the middles of the stacks, such as a funnel; `"wiggle"` shifts the stacks to minimize the changes of slope, such as a streamgraph, with order `"inside-out"` by default. An unknown offset throws "unknown offset".
- _chunk_: wraps equal values, such as the units of [_cm_.unitY](#cm-unity), in rows of _chunk_, like the cells of a waffle. Within a row, each value takes one of _chunk_ columns of its band on _x_, if it has one.
- _padding_: the gaps between the cells of chunks, as a fraction, 0.1 by default.

```js eval t=example
const data = await d3.csv("/data/population-state-age.csv", d3.autoType);
const ages = Array.from(new Set(data.map((d) => d.age)));

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(data.filter((d) => ["CA", "TX", "NY", "FL"].includes(d.state)))
  .transform(cm.encode, {x: "state", y: "population", fill: "age"})
  .transform(cm.spreadX)
  .transform(cm.stackX, {order: ages}) // x has bands: grouped columns
  .transform(cm.plane, {
    y: {tickFormat: "s", grid: true},
    fill: {legend: true},
  })
  .add(cm.rect);

root.render();
document.body.append(renderer.node());
```

## _cm_.stackX(_[options]_) {#cm-stackx}

Like [_cm_.stackY](#cm-stacky), but stacks _x_ per _y_, from _x1_ to _x_, such as stacked bars or a pie in [_cm_.polar](/docs/vis/coordinates#cm-polar). After [_cm_.spreadX](#cm-spreadx), it splits the bands of _x_ among the series, for grouped columns.

## _cm_.stackEnter(_[options]_) {#cm-stackenter}

Stacks the entrances of the rows along time, like [G2](https://g2.antv.antgroup.com/)'s stackEnter: groups of rows enter one after another, and the rows of a group step after one another. It only arranges the rows; [_cm_.plane](/docs/vis/coordinates#cm-plane) and [_cm_.polar](/docs/vis/coordinates#cm-polar) compute the delays once they have scaled the encoded timings, so it needs a flow with a [transition](/docs/core/transitions).

- _by_: the name of the channel that groups the rows, by default the series (_z_, else _fill_, else _stroke_); `null` for one group.
- _order_: an array of the values of the groups, in order; by default, the order of first appearance, or the domain of the series.
- _reverse_: reverses the order of the groups, false by default.
- _step_: the milliseconds between the rows of a group, 0 by default.
- _gap_: the milliseconds between a group's end and the next one's start, 0 by default.
- _duration_: the duration of each row, unless _enterDuration_ is encoded; by default, the flow's.

It reads its channel as it is, so it goes before the transforms that rewrite it, such as [_cm_.stackX](#cm-stackx) for grouped bars.

Timings are a scale too. Encoded timings, such as `{enterDelay: "start", enterDuration: "length"}`, are milliseconds, unless their scale, named _time_ by default, has a range: `{time: {range: [0, 3000]}}` plays them from 0 to the largest in 3s, and `{time: {domain: [0, 1], range: [0, 600]}}` at 600ms per unit. A timing can name another scale with `{value, scale}`.

```js
flow
  .transform(cm.encode, {x: "category", y: "value", fill: "position"})
  .transform(cm.stackEnter, {step: 100, gap: 200, duration: 300})
  .transform(cm.spreadX)
  .transform(cm.stackX)
  .transform(cm.plane)
  .add(cm.rect, {appear: true, enter: {clipTop: 1}});
```

See [Nightingale entrance](/examples/nightingale-entrance).

## _cm_.stackExit(_[options]_) {#cm-stackexit}

Like [_cm_.stackEnter](#cm-stackenter), but for exits, with _exitDuration_.

## _cm_.spreadX(_[options]_) {#cm-spreadx}

Places each category of _x_ in a band, from _x_ to _x1_, like a d3 band scale, such as the columns of a bar chart. _y_ gets a baseline of 0 in _y1_ if it's numeric and _y1_ isn't bound. The axis of _x_ then labels the categories.

- _padding_: the padding of the bands, inner and outer, 0.1 by default.
- _paddingInner_, _paddingOuter_: each padding, _padding_ by default.
- _align_: how the outer padding is shared, 0.5 by default.
- _sort_: the order of the categories, ascending by default; false for the order of the rows; or the name of a channel, such as `"y"`, to order by its maximum, descending with `"-y"`.
- _domain_: the categories, in order, instead of sorting them.
- _flex_: the name of a channel whose sum over each category sets the width of its band, such as the columns of a Marimekko chart.
- _chunk_: instead of categories, puts the rows in slots, _chunk_ rows at a time, grouped by the bands they already share; no channel is needed.

Spread again, a position that already has bands subdivides each row's band into slots, one per row, such as the squares of a waffle row in the band of its category:

```js
flow
  .transform(cm.encode, {x: "lake", y: "count", fill: "species"})
  .transform(cm.spreadX) // a band per lake
  .transform(cm.unitY) // a row per unit of count
  .transform(cm.spreadY, {chunk: 5}) // rows of 5 units
  .transform(cm.spreadX) // each unit in its slot of the lake's band
  .transform(cm.plane, {y: {axis: null}})
  .add(cm.rect);
```

## _cm_.spreadY(_[options]_) {#cm-spready}

Like [_cm_.spreadX](#cm-spreadx), for the categories of _y_, such as the bars of a horizontal bar chart. Categories in bands go down from the top.

## _cm_.unitY(_[options]_) {#cm-unity}

Turns the rows into one row per unit, such as the squares of a waffle. The rows are grouped by _x_ and by series; the amount of a group is the sum of its _y_, else its number of rows, and it gets round(|amount| / _unit_) rows, each with _y_ set to ±_unit_ and the other channels of the group's first row. The datum of each is the rows of its group. Then stack or spread them, such as with `cm.stackY({chunk})`.

- _unit_: the amount a row stands for, 1 by default.
- _order_: orders the units of each group by series, as in [_cm_.stackY](#cm-stacky).

## _cm_.unitX(_[options]_) {#cm-unitx}

Like [_cm_.unitY](#cm-unity), along _x_, grouped by _y_.

## _cm_.fold(_options_) {#cm-fold}

Folds fields of each row into rows of their own, like Vega-Lite's fold. With `{x: fields}`, a row becomes one row per field, whose _x_ is the name of the field and _y_ its value, such as the dimensions of parallel coordinates; with `{y: fields}`, the other way. The names of the fields are the categories of _x_, in order. Each new row keeps its datum, the row it came from, and the channels encoded before, such as a _stroke_; _z_, unless encoded, is the row it came from, so a line goes through the fields of each row. Giving both _x_ and _y_, or neither, throws.

```js
flow
  .transform(cm.encode, {stroke: "species"})
  .transform(cm.fold, {
    x: ["culmen_length_mm", "culmen_depth_mm", "flipper_length_mm"],
  })
  .transform(cm.plane, {y: {by: "x"}}) // a scale per field
  .add(cm.lineY);
```

See [Parallel coordinates](/examples/parallel-coordinates).

## _cm_.pack(_[options]_) {#cm-pack}

Packs the rows of each group into a grid of square cells that fills its frame, like G2's pack, row by row from the bottom left, in input order. Each row gets its cell as _x_, _x1_, _y_ and _y1_, in pixels. It reads the frame, so it goes after [_cm_.plane](/docs/vis/coordinates#cm-plane), typically in a chart nested in the bands of another, such as the dots of a unit chart in each facet.

- _share_: if true, every grid is laid out for the largest count, so that frames of the same size get the same cells; false by default.

```js
const classes = flow
  .transform(cm.encode, {x: ([pclass]) => pclass})
  .transform(cm.spreadX)
  .transform(cm.plane)
  .append(cm.g);

classes
  .data(([, rows]) => rows)
  .transform(cm.encode, {fill: (d) => (d.survived ? "Yes" : "No")})
  .transform(cm.plane)
  .transform(cm.pack)
  .add(cm.circle, cm.inset("7.5%"));
```

See [Nested unit chart](/examples/unit-nested).
