# Marks

Marks are the shapes added to a chart after its [coordinate system](/docs/vis/coordinates), with `flow.add(shape, options)`. They read the channels in pixels, and their options follow [the rules for strings](/docs/vis/encode#strings). Most marks are core [shapes](/docs/core/shapes): a bar is a [_cm_.rect](/docs/core/shapes) from _x_ to _x1_ and _y_ to _y1_, a dot a [_cm_.circle](/docs/core/shapes), and a rule `cm.annotate(cm.link)`. The vis layer adds the marks drawn per series, wedges and labels, and annotations.

Every mark takes the _filter_ option: a function of the row, or a [selection](/docs/vis/interaction#cm-selection), to draw only the rows it chooses.

```js eval t=example
const aapl = await d3.csv("/data/aapl.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 300});
const root = cm.flow().renderer(renderer);

root
  .data(aapl)
  .transform(cm.encode, {x: "Date", y: "Close", y1: 0})
  .transform(cm.plane, {y: {grid: true}})
  .add(cm.areaY, {fill: "steelblue", fillOpacity: 0.2})
  .add(cm.lineY, {stroke: "steelblue"});

root.render();
document.body.append(renderer.node());
```

## _cm_.lineY(_[options]_) {#cm-liney}

Draws one line per series, by _z_, else _fill_, else _stroke_, along _x_ at _y_, such as a time series. The points of a series are sorted by _x_, and a missing value breaks the line. A row with a band on _x_, such as a bar of [_cm_.spreadX](/docs/vis/data-transforms#cm-spreadx), is at the middle of its band. Like Plot, a line is stroked with the current color, 1.5px wide, with round caps and joins, and isn't filled.

- _curve_: the [curve](#curves), `"linear"` by default.
- _stroke_, _strokeOpacity_, _strokeWidth_, _strokeCap_, _strokeJoin_: its paint, read from the first row of each series.

## _cm_.lineX(_[options]_) {#cm-linex}

Like [_cm_.lineY](#cm-liney), along _y_ at _x_, such as a vertical line.

## _cm_.lineRadial(_[options]_) {#cm-lineradial}

The line of [_cm_.polar](/docs/vis/coordinates#cm-polar): _x_ is the angle and _y_ the radius. Its segments follow the circle, and its curve applies in angle and radius; between categories of angles at points, such as the spokes of a radar chart, segments are straight and the curve applies on the screen, such as `"cardinal-closed"`.

## _cm_.areaY(_[options]_) {#cm-areay}

Draws one area per series along _x_, from _y1_ to _y_, such as the layers of a stacked area chart after [_cm_.stackY](/docs/vis/data-transforms#cm-stacky). Without _y1_, the area is empty. Over the bands of [_cm_.spreadX](/docs/vis/data-transforms#cm-spreadx), it's flat across each bar, so that with curve `"bump-x"` it's a ribbon between bars.

- _curve_: the [curve](#curves), `"linear"` by default.
- _fill_, _fillOpacity_, _stroke_, _strokeOpacity_, _strokeWidth_: its paint, read from the first row of each series.

## _cm_.areaX(_[options]_) {#cm-areax}

Like [_cm_.areaY](#cm-areay), along _y_ from _x1_ to _x_, such as the halves of a population pyramid.

## _cm_.areaRadial(_[options]_) {#cm-arearadial}

The area of [_cm_.polar](/docs/vis/coordinates#cm-polar): _x_ is the angle, _y_ the outer radius and _y1_ the inner radius. Like [_cm_.lineRadial](#cm-lineradial), its edges follow the circle, except between categories of angles at points.

## Curves {#curves}

The _curve_ of a line or area names one of Plot's curves, case-insensitive: `"linear"`, `"linear-closed"`, `"step"`, `"step-after"`, `"step-before"`, `"basis"`, `"basis-closed"`, `"bump-x"`, `"bump-y"`, `"cardinal"`, `"cardinal-closed"`, `"catmull-rom"`, `"catmull-rom-closed"`, `"monotone-x"`, `"monotone-y"` and `"natural"`; or a d3 curve factory. An unknown name throws "unknown curve".

## _cm_.wedge(_[options]_) {#cm-wedge}

Draws the wedges of [_cm_.polar](/docs/vis/coordinates#cm-polar) with d3.arc, such as the slices of a pie or the petals of a rose. _x_ and _x1_ are the angles of a wedge, in either order, and _y_ and _y1_ its outer and inner radii, so that the bands and stacks of a chart become wedges. Wedges interpolate in angle and radius in [transitions](/docs/core/transitions). To draw an arc at a position of your own, use [_cm_.arc](/docs/core/shapes#cm-arc).

- _padAngle_: the angle between wedges, 0 by default.
- _cornerRadius_: the radius of the rounded corners, 0 by default.
- _sweep_: the fraction of the wedge drawn from its start angle, such as `enter: {sweep: 0}` for a wedge that opens like a wheel.
- _fill_, _fillOpacity_, _stroke_, _strokeOpacity_, _strokeWidth_: its paint.

## _cm_.label(_[options]_) {#cm-label}

Like G2's labels, draws a text placed in or around the box of each row, from _x_ to _x1_ and _y_ to _y1_, such as a bar, with the font of the axes. A position given without its pair, such as `{x: "x1"}`, is a point. On a wedge of [_cm_.polar](/docs/vis/coordinates#cm-polar), it's placed by angle and radius. Every option can vary by row.

- _text_: the text, such as a field `"name"`.
- _format_: a function or a d3-format specifier for the text.
- _position_: `"center"` by default; a side or corner inside the box, such as `"inside-right"` or `"inside-top-left"`; or outside it, such as `"top"` or `"right"`. On a wedge, `"center"`, `"inside"` or `"outside"` its outer radius.
- _padding_: the distance from the edge, 4 by default.
- _dx_, _dy_: nudges after placing it.
- _contrast_: true for a black or white fill that contrasts with the fill bound to the flow; or a color to contrast with.
- _halo_: true for a white halo, or a color; _haloWidth_: its width, 3 by default.
- _fill_, _fillOpacity_, _stroke_, _strokeOpacity_, _strokeWidth_: its own paint; it doesn't take the colors of the mark it labels.
- _textAlign_, _textBaseline_, _fontFamily_, _fontSize_, _fontWeight_, _rotate_: its text.

```js eval t=example
const alphabet = await d3.csv("/data/alphabet.csv", d3.autoType);

const renderer = cm.svg({width: 640});
const root = cm.flow().renderer(renderer);

root
  .data(alphabet)
  .transform(cm.encode, {y: "letter", x: "frequency"})
  .transform(cm.spreadY, {sort: "-x"})
  .transform(cm.plane, {x: {percent: true, grid: true}})
  .add(cm.rect, {fill: "steelblue"})
  .add(cm.label, {
    text: "frequency",
    format: ".1%",
    position: "inside-right",
    contrast: "steelblue",
  });

root.render();
document.body.append(renderer.node());
```

## _cm_.annotate(_shape_) {#cm-annotate}

Turns a _shape_ into an annotation, which draws its own data in data units through the scales of the chart, such as a rule at a value. It returns a mark: `flow.add(cm.annotate(cm.link), {y: 0})`. Its options are those of the shape, with:

- _data_: its own data; without it, it draws one row. With data, strings of its options name fields of it, such as `{x: "date", text: "note"}`; without, strings are constants, such as `{x: "A"}` for a category.
- _x_, _x1_, _y_, _y1_: positions in data units. A missing position spans the frame for shapes with extents, [_cm_.link](/docs/core/shapes) and [_cm_.rect](/docs/core/shapes), else sits in the middle of the frame. A rect covers whole bands.

Annotations don't change the scales.

```js
flow
  .add(cm.annotate(cm.link), {y: 0}) // a rule along y = 0
  .add(cm.annotate(cm.rect), {
    x: 1990,
    x1: 2000,
    fill: "currentColor",
    fillOpacity: 0.1,
  }) // a band
  .add(cm.annotate(cm.text), {
    data: notes,
    x: "date",
    y: "value",
    text: "note",
  });
```
