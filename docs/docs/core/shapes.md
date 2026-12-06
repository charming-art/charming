# Shapes

The **primitives** are the shapes that renderers draw. [_flow_.append](/docs/core/flow#flow-append) draws one for each row of a flow, except [line](#cm-line) and some [polygons](#cm-polygon), which draw one for a group of rows, with each channel computed from an option. Positions are in pixels, or in cells with the [terminal renderer](/docs/renderers/terminal). To build shapes of your own, see [Extensions](/docs/core/extensions).

```js eval t=example
const renderer = cm.svg({width: 640, height: 120});
const root = cm.flow().renderer(renderer);

root.append(cm.circle, {x: 60, y: 60, r: 40, fill: "steelblue"});

root.append(cm.rect, {
  x: 130,
  y: 20,
  width: 80,
  height: 80,
  fill: "orange",
});

root.append(cm.triangle, {
  x: 240,
  y: 100,
  x1: 320,
  y1: 100,
  x2: 280,
  y2: 20,
  fill: "seagreen",
});

root.append(cm.link, {
  x: 350,
  y: 100,
  x1: 430,
  y1: 20,
  stroke: "black",
  strokeWidth: 4,
});

root
  .data([460, 490, 520, 550, 580, 610])
  .append(cm.line, {
    x: (d) => d,
    y: (_, i) => (i % 2 ? 30 : 90),
    stroke: "crimson",
    strokeWidth: 2,
  });

root.render();
document.body.append(renderer.node());
```

Most primitives take these channels, as each entry lists:

- **fill** — the fill color.
- **fillOpacity** — the fill opacity, from 0 to 1, which replaces the alpha of the fill.
- **stroke** — the stroke color.
- **strokeOpacity** — the stroke opacity, from 0 to 1.
- **strokeWidth** — the stroke width in pixels.

Every shape also takes the options of [_flow_.append](/docs/core/flow#flow-append), such as **filter** and [**clip**](#clipping), and the options of [transitions](/docs/core/transitions).

## _cm_.circle {#cm-circle}

Draws circles. Channels: **x**, **y**, the center (default `0`); **r**, the radius; **fill**, **fillOpacity**, **stroke**, **strokeOpacity**, **strokeWidth**.

Like [rect](#cm-rect), a circle can also span a box from **x** to **x1** and from **y** to **y1**: it's centered in the box, and without **r**, fits it.

```js
root.append(cm.circle, {x: 50, y: 50, r: 30, fill: "steelblue"});
```

## _cm_.ellipse {#cm-ellipse}

Draws ellipses. Channels: **x**, **y**, the center (default `0`); **rx**, **ry**, the radii along _x_ and _y_; **fill**, **fillOpacity**, **stroke**, **strokeOpacity**, **strokeWidth**.

Like a [circle](#cm-circle), an ellipse can also span a box from **x** to **x1** and from **y** to **y1**: it's centered in the box, and without **rx** and **ry**, it fills it, while a circle fits its smaller side. A missing radius, along a position that doesn't span, is the other one, so that an ellipse with only **rx** is a circle. In [_cm_.polar](/docs/vis/coordinates), it fits its wedge like a circle, as its axes don't turn. Here, the bars of a histogram are ellipses:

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
  .add(cm.ellipse)
  .add(cm.annotate(cm.link), {y: 0});

root.render();
document.body.append(renderer.node());
```

## _cm_.arc {#cm-arc}

Draws arcs, like [d3.arc](https://d3js.org/d3-shape/arc): wedges, or rings with an inner radius. Channels:

- **x**, **y** — the center (default `0`).
- **r** — the radius.
- **innerRadius** — the inner radius (default `0`), for a ring.
- **startAngle**, **endAngle** — the angles in radians, clockwise from 12 o'clock (default `0` and `2 * Math.PI`, a full turn), such as `-Math.PI / 2` to `Math.PI / 2` for the top half.
- **padAngle**, **cornerRadius** — as in d3.arc (default `0`).
- **fill**, **fillOpacity**, **stroke**, **strokeOpacity**, **strokeWidth**.

Like a [circle](#cm-circle), an arc is centered in a box from **x** to **x1** and from **y** to **y1**, if given, and in [_cm_.polar](/docs/vis/coordinates), at the middle of the wedge of its rows, while **r**, **startAngle** and **endAngle** stay its own. Without **r**, it throws an error, as it would draw nothing. Arcs interpolate in angle and radius in [transitions](/docs/core/transitions), and **sweep** draws a fraction of an arc from its start angle, such as `enter: {sweep: 0}` to open like a wheel. For the wedges of a chart in [_cm_.polar](/docs/vis/coordinates), use [_cm_.wedge](/docs/vis/marks#cm-wedge).

```js eval t=example
const renderer = cm.svg({width: 640, height: 300});
const root = cm.flow().renderer(renderer);

// Nested half circles, black and white in turn, above and below.
const halves = Array.from({length: 16}, (_, i) => ({
  x: i < 8 ? 160 : 480,
  r: 140 - (i % 8) * 16,
  top: i < 8,
  fill: i % 2 ? "white" : "black",
}));

root.data(halves).append(cm.arc, {
  x: (d) => d.x,
  y: 150,
  r: (d) => (d.top ? d.r : d.r * 0.6),
  startAngle: (d) => (d.top ? -Math.PI / 2 : Math.PI / 2),
  endAngle: (d) => (d.top ? Math.PI / 2 : (3 * Math.PI) / 2),
  fill: (d) => d.fill,
});

document.body.append(root.render().node());
```

## _cm_.rect {#cm-rect}

Draws rectangles. Channels:

- **x**, **y** — the top-left corner, or the center with `anchor: "center"`.
- **width**, **height** — the size.
- **x1**, **y1** — the other corner, instead of **width** or **height**, in either direction.
- **anchor** — `"start"` (default) or `"center"`.
- **rotate** — the angle in radians, clockwise, around the center.
- **fill**, **fillOpacity**, **stroke**, **strokeOpacity**, **strokeWidth**.

```js eval t=example
const renderer = cm.svg({width: 320, height: 120});
const root = cm.flow().renderer(renderer);

root.append(cm.rect, {x: 20, y: 20, x1: 140, y1: 100, fill: "orange"});

root.append(cm.rect, {
  x: 240,
  y: 60,
  width: 60,
  height: 60,
  anchor: "center",
  rotate: Math.PI / 4,
  fill: "steelblue",
});

root.render();
document.body.append(renderer.node());
```

## _cm_.link {#cm-link}

Draws straight lines from (**x**, **y**) to (**x1**, **y1**). Channels:

- **stroke** — the color (default `"#000"`), with **strokeOpacity** and **strokeWidth** (default `1`).
- **strokeCap** — `"butt"` (default), `"round"` or `"square"`.
- **rotate** — the angle in radians, clockwise.
- **transformOrigin** — the point to turn around: `"start"` (default), `"center"` or `"end"`.

```js
root.append(cm.link, {
  x: 0,
  y: 0,
  x1: 100,
  y1: 50,
  stroke: "steelblue",
  strokeCap: "round",
});
```

## _cm_.line {#cm-line}

Draws one line through the points (**x**, **y**) of the rows of each group. Its **stroke** and **strokeWidth** are those of the first row. Option:

- **close** — whether to close the line (default `false`).

```js eval t=example
const renderer = cm.svg({width: 320, height: 120});
const root = cm.flow().renderer(renderer);

root
  .data(d3.range(40))
  .append(cm.line, {
    x: (d) => 10 + d * 7.5,
    y: (d) => 60 + Math.sin(d / 3) * 40,
    stroke: "black",
    strokeWidth: 2,
  });

root.render();
document.body.append(renderer.node());
```

## _cm_.triangle {#cm-triangle}

Draws triangles through (**x**, **y**), (**x1**, **y1**) and (**x2**, **y2**). Channels: **fill**, **stroke**, **strokeWidth**, and **rotate**, the angle in radians.

```js
root.append(cm.triangle, {
  x: 0,
  y: 0,
  x1: 10,
  y1: 0,
  x2: 10,
  y2: 10,
  fill: "seagreen",
});
```

## _cm_.polygon {#cm-polygon}

Draws polygons. Channels: **x**, **y**, the points; **fill**, **fillOpacity**, **stroke**, **strokeOpacity**, **strokeWidth**.

If **x** and **y** are numbers, the rows of a group are the points of one polygon, colored by the first row:

```js
root
  .data(d3.range(6))
  .append(cm.polygon, {
    x: (i) => 160 + Math.cos((i / 6) * Math.PI * 2) * 50,
    y: (i) => 60 + Math.sin((i / 6) * Math.PI * 2) * 50,
    fill: "steelblue",
  });
```

If they're arrays, each row is a polygon:

```js
root
  .data([{x: [0, 10, 10], y: [0, 0, 10]}])
  .append(cm.polygon, {x: (d) => d.x, y: (d) => d.y});
```

## _cm_.path {#cm-path}

Draws paths. Channels:

- **d** — an SVG path string, or an array of commands such as `[["M", 0, 0], ["L", 10, 0], ["Z"]]`, whose arc rotations are in radians.
- **x**, **y** — an offset (default `0`).
- **fill**, **fillOpacity**, **stroke**, **strokeOpacity**, **strokeWidth**, **strokeCap**, **strokeJoin**. A path is filled or stroked only if given a fill or a stroke.

A [d3-shape](https://d3js.org/d3-shape) generator gives **d** as a string:

```js eval t=example
const renderer = cm.svg({width: 320, height: 120});
const root = cm.flow().renderer(renderer);
const curve = d3.line().curve(d3.curveBasis);

root.append(cm.path, {
  d: curve([
    [20, 100],
    [100, 0],
    [220, 120],
    [300, 20],
  ]),
  stroke: "black",
  strokeWidth: 2,
});

root.render();
document.body.append(renderer.node());
```

## _cm_.pathContext() {#cm-path-context}

Returns a [d3-path](https://d3js.org/d3-path)-compatible context that records path commands as arrays instead of a string. Call the [CanvasPathMethods](https://html.spec.whatwg.org/multipage/canvas.html#canvaspath) on it (_moveTo_, _lineTo_, _quadraticCurveTo_, _bezierCurveTo_, _arc_, _arcTo_, _rect_, _closePath_), then _context_.toArray() to get the commands, the **d** of [_cm_.path](#cm-path), so a path from [d3-shape](https://d3js.org/d3-shape) or [d3-geo](https://d3js.org/d3-geo) is drawn without parsing a string. Return the commands from a function, such as `d: () => context.toArray()`, since an [array option](/docs/core/flow#flow-append) gives one value per row.

```js
const context = cm.pathContext();
context.moveTo(0, 0);
context.lineTo(10, 0);
context.lineTo(10, 10);
context.closePath();
context.toArray(); // [["M", 0, 0], ["L", 10, 0], ["L", 10, 10], ["Z"]]
```

For example, with d3-geo:

```js eval t=example
const renderer = cm.svg({width: 320, height: 320});
const root = cm.flow().renderer(renderer);
const sphere = {type: "Sphere"};
const projection = d3.geoOrthographic().fitSize([320, 320], sphere);
const path = d3.geoPath(projection);

function commands(object) {
  const context = cm.pathContext();
  path.context(context)(object);
  return context.toArray();
}

root.append(cm.path, {d: () => commands(sphere), stroke: "black"});
root.append(cm.path, {
  d: () => commands(d3.geoGraticule10()),
  stroke: "#ccc",
});
root.append(cm.path, {
  d: () => commands(d3.geoCircle().center([20, 30]).radius(30)()),
  fill: "steelblue",
  fillOpacity: 0.5,
});

root.render();
document.body.append(renderer.node());
```

## _cm_.point {#cm-point}

Draws dots at **x** and **y** (default `0`), 1 pixel in radius, colored by **stroke** (default black), with **strokeWidth**. On the terminal, a point is one cell, and its **stroke** can be a cell, such as `"cell(@, black, yellow)"`; see [cells](/docs/renderers/terminal#cells).

```js
root.data(points).append(cm.point, {x: (d) => d[0], y: (d) => d[1]});
```

## _cm_.text {#cm-text}

Draws texts. Channels:

- **text** — the text.
- **format** — a function of the text, or a [d3-format](https://d3js.org/d3-format) specifier such as `",d"`, for numbers. With it, a number interpolates in [transitions](/docs/core/transitions), as a ticker.
- **x**, **y** — the position. With **x1** or **y1**, the text is centered in that box.
- **fontSize** — in pixels (default `14`), with **fontFamily** and **fontWeight** (default `"normal"`).
- **textAlign** — `"start"`, `"center"` or `"end"`.
- **textBaseline** — `"top"`, `"middle"`, `"bottom"`, `"hanging"`, `"alphabetic"` (default) or `"ideographic"`.
- **rotate** — the angle in radians, around the position.
- **fill**, **fillOpacity**, **stroke**, **strokeOpacity**, **strokeWidth**, **strokeJoin**. A stroked text is filled only if given a fill.
- **paintOrder** — `"stroke"` paints the stroke under the fill, such as for the halo of a label.

```js eval t=example
const renderer = cm.svg({width: 320, height: 80});
const root = cm.flow().renderer(renderer);

root.append(cm.text, {
  text: 1234567,
  format: ",d",
  x: 160,
  y: 40,
  fontSize: 36,
  fontWeight: "bold",
  textAlign: "center",
  textBaseline: "middle",
  fill: "orange",
  stroke: "black",
});

root.render();
document.body.append(renderer.node());
```

## _cm_.g {#cm-g}

Draws nothing itself, and holds the shapes appended to it, drawn at each of its rows, translated by **x** and **y** and turned by **rotate**, in radians. Any shape holds what's appended to it this way; _cm_.g is the one that draws nothing.

```js eval t=example
const renderer = cm.svg({width: 320, height: 120});
const root = cm.flow().renderer(renderer);

root
  .data([0, 1, 2, 3])
  .append(cm.g, {
    x: (d) => 40 + d * 80,
    y: 60,
    rotate: (d) => (d * Math.PI) / 8,
  })
  .append(cm.rect, {
    x: 0,
    y: 0,
    width: 40,
    height: 40,
    anchor: "center",
    fill: "steelblue",
  });

root.render();
document.body.append(renderer.node());
```

## _cm_.clear {#cm-clear}

Fills the whole renderer with **fill**, such as the background of a frame. On SVG, clearing at the root also removes what was drawn before.

```js
root.append(cm.clear, {fill: "black"});
```

## Clip insets

The channels **clipTop**, **clipRight**, **clipBottom** and **clipLeft** cut a fraction of a primitive's own box from each side, from `0` (default) to `1`: `clipRight: 0.5` shows its left half, and `clipTop: 1` hides it. A text's box is estimated from its characters; a path isn't clipped. In [transitions](/docs/core/transitions), they interpolate, so that `enter: {clipTop: 1}` wipes a bar in from the bottom. Only renderers that clip, SVG, Canvas and the terminal, draw them.

```js eval t=example
const renderer = cm.svg({width: 320, height: 140});
const root = cm.flow().renderer(renderer);
const sides = ["clipTop", "clipRight", "clipBottom", "clipLeft"];

root
  .data(sides)
  .append(cm.rect, {
    x: (_, i) => 20 + i * 75,
    y: 10,
    width: 60,
    height: 100,
    fill: "steelblue",
    clipTop: (d) => (d === "clipTop" ? 0.5 : 0),
    clipRight: (d) => (d === "clipRight" ? 0.5 : 0),
    clipBottom: (d) => (d === "clipBottom" ? 0.5 : 0),
    clipLeft: (d) => (d === "clipLeft" ? 0.5 : 0),
  });

root
  .data(sides)
  .append(cm.text, {
    x: (_, i) => 50 + i * 75,
    y: 130,
    text: (d) => d,
    textAlign: "center",
    fontSize: 11,
  });

root.render();
document.body.append(renderer.node());
```

## Filtering

The **filter** option of any shape draws only the rows for which it's truthy: a constant, an array, a function of the row, or the name of a bound channel. The rows drawn keep their indices, so channels and [transitions](/docs/core/transitions) still match them.

```js
root
  .data(d3.range(10))
  .append(cm.circle, {
    x: (d) => d * 20,
    y: 20,
    r: 5,
    filter: (d) => d % 2 === 0,
  });
```

## Clipping

The **clip** option of any primitive clips it to the clip of its context, such as the frame of [_cm_.plane](/docs/vis/coordinates), with what's appended to it. It defaults to the context's, such as `cm.plane({clip: true})`: `clip: false` draws one shape outside the frame, and `clip: true` clips one shape in a plane that doesn't. Custom shapes aren't clipped as a whole; the primitives they make are. Only SVG, Canvas and the terminal clip.
