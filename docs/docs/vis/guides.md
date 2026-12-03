# Guides

Guides explain the scales of a chart: axes for positions, legends for colors, radii and opacities, and tips for rows. [_cm_.plane](/docs/vis/coordinates#cm-plane) draws its axes implicitly, and both coordinate systems draw the legends of scales given _legend_, with the options of [their scales](/docs/vis/coordinates#scale-options), such as `{x: {axis: "top", grid: true}, fill: {legend: true}}`. An axis or legend added explicitly with `flow.add` replaces the implicit one of its kind for the same scale. Guides are drawn after the coordinate system.

```js eval t=example
const aapl = await d3.csv("/data/aapl.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 300});
const root = cm.flow().renderer(renderer);

root
  .data(aapl)
  .transform(cm.encode, {x: "Date", y: "Close"})
  .transform(cm.plane, {marginRight: 40, y: {grid: true}})
  .add(cm.lineY)
  .add(cm.axisY, {
    anchor: "right",
    label: "Close ($)",
    tickFormat: "$,.0f",
  });

root.render();
document.body.append(renderer.node());
```

## _cm_.axisX(_[options]_) {#cm-axisx}

Draws the axis of _x_ recorded by [_cm_.plane](/docs/vis/coordinates#cm-plane): its tick marks, tick labels and title, at the bottom of the frame by default, and in [_cm_.polar](/docs/vis/coordinates#cm-polar), the angle axis on a ring. Its options default to those of the scale of _x_.

- _anchor_: `"bottom"` or `"top"`; in polar, `"outer"` or `"inner"`, the edge of the hole, which is the default if there is one.
- _ticks_: a count of ticks, or an array of tick values. By default, one per 80px.
- _tickFormat_: a function, or a d3-format or d3-time-format specifier, such as `"s"` or `"%b"`.
- _tickSize_: the length of the tick marks, 6 by default.
- _tickPadding_: the gap between tick marks and labels, 3 by default.
- _tickRotate_: the rotation of the tick labels, in degrees.
- _grid_: whether to draw grid lines across the frame, false by default; spokes in polar.
- _label_: the title, by default the scale's label, with an arrow for a continuous scale; null for none.
- _labelAnchor_: where the title is: `"left"`, `"center"` or `"right"`; by default at the right of a continuous axis and the middle of a discrete one.
- _offset_: the distance from the frame, 0 by default.
- _color_: the color of the tick marks, labels and title.

With `{y: {by: "x"}}`, there is an axis of _y_ at each category of _x_. In facets, only the cells along the anchor are labeled. The margins of [_cm_.plane](/docs/vis/coordinates#margins) fit the implicit axes; an explicit axis with other options may need a margin given.

## _cm_.axisY(_[options]_) {#cm-axisy}

Like [_cm_.axisX](#cm-axisx), for _y_: on the left by default, or `"right"`. Its ticks are one per 35px by default. Its _labelAnchor_ is `"top"`, `"center"` or `"bottom"`: by default level at the top of a continuous axis, and turned along the middle of a discrete one. Axes of _y_ on the same side stack outward.

In [_cm_.polar](/docs/vis/coordinates#cm-polar), it's the radius axis along 12 o'clock, with a ring per tick as its _grid_, true by default, and no tick marks; it takes no _anchor_. By the categories of the angle, `{y: {by: "x"}}`, there is a radius axis along each spoke, and the grid draws _rings_ evenly spaced rings, 4 by default.

## _cm_.axis(_[options]_) {#cm-axis}

Draws both axes. The options _x_ and _y_ are the options of each axis, or false to skip it; the other options apply to both.

```js
flow.add(cm.axis, {grid: true, y: {anchor: "right"}});
```

## _cm_.legend(_[options]_) {#cm-legend}

Draws the legends of the colors, radii and opacities of the chart, under their titles: swatches for categorical colors, a ramp with ticks for continuous colors and opacities, and circles for radii. Like Plot, they're at the top of the chart by default, side by side, wrapping into rows; on the right, like Vega-Lite, they're stacked, wrapping into columns. The options _fill_, _stroke_, _r_, _fillOpacity_ and _strokeOpacity_ are the options of each legend, or false to skip it; the other options apply to all of them.

- _anchor_: `"top"` or `"right"`.
- _label_: the title, by default the scale's label.
- _ticks_: the count of ticks of a ramp, or of circles, 3 by default.
- _tickFormat_: a function, or a d3-format specifier.
- _width_: the width of a ramp at the top, 240 by default.
- _height_: the height of a ramp on the right, 120 by default.
- _as_: a [selection](/docs/vis/interaction#cm-selection) that clicking the items of a categorical legend sets; see [Interaction](/docs/vis/interaction#legends).
- _source_, _multiple_, _fade_: how it selects.

```js
flow
  .transform(cm.plane, {fill: {legend: true}}) // implicit, at the top
  .add(cm.rect)
  .add(cm.legend, {
    fill: {label: "Age", tickFormat: (d) => d.toUpperCase()}, // replaces it
  });
```

A chart nested in a grid of cells draws its legends once for the grid.

## _cm_.tip(_[options]_) {#cm-tip}

Like Plot's tip, draws a box describing each row it draws, pointing at it: above it if it fits, else below, moving inward at the edges. Add it with a _filter_, such as a [selection](/docs/vis/interaction#cm-selection) set by [_cm_.nearestX](/docs/vis/interaction#cm-nearestx), so that it describes the rows hovered. It's drawn over everything else.

- _channels_: the lines of the box, by label, as fields of the datum or functions of the row, such as `{Date: "date", Price: (d) => d.datum.close}`. By default, the positions and the series as encoded, labeled like their scales.
- _title_: a title, a field of the datum or a function of the row.
- _format_: a function of the values, or functions by label, such as `{Close: (d) => d.toFixed(2)}`. By default, numbers in en-US and dates in ISO 8601.
- _shared_: `"x"` or true to describe every row at the same _x_ in one box, such as the series of a multi-line chart at the date hovered, titled by the _x_, with a line per series; `"y"` for the same along _y_.
- _value_: with _shared_, the value of each line, _y_ by default (_x_ with `"y"`), labeled by its name if a string.
- _anchor_: with _shared_, where the box is along the frame: `"top"`, `"middle"` or `"bottom"`, or with `"y"`, `"left"`, `"middle"` or `"right"`.
- _rule_: with _shared_, also draws a rule across the frame at the shared position.

In [_cm_.polar](/docs/vis/coordinates#cm-polar), a box points at the middle of its row, and a shared box sits outside the spoke or ring shared.

```js eval t=example
const symbols = ["AAPL", "AMZN", "GOOG", "IBM"];
const tables = await Promise.all(
  symbols.map((s) => d3.csv(`/data/${s.toLowerCase()}.csv`, d3.autoType)),
);
const data = symbols.flatMap((Symbol, i) =>
  tables[i].map((d) => ({Symbol, ...d})),
);
const hover = cm.selection();

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(data)
  .transform(cm.encode, {x: "Date", y: "Close", stroke: "Symbol"})
  .transform(cm.plane, {y: {grid: true}, stroke: {legend: true}})
  .add(cm.lineY)
  .add(cm.nearestX, {as: hover, shared: "x"})
  .add(cm.tip, {
    filter: hover,
    shared: true,
    rule: true,
    format: {Close: (d) => d.toFixed(2)},
  });

root.render();
document.body.append(renderer.node());
```
