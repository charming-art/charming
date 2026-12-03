# Extensions

A shape is a function that [_flow_.append](/docs/core/flow#flow-append) calls. There are three kinds, each defined by a function:

- a [**primitive**](#cm-primitive) draws with the renderer, such as [_cm_.circle](/docs/core/shapes#cm-circle);
- a [**shape**](#cm-shape) is made of other shapes, evaluated per row, such as a dot with a label;
- a [**mark**](#cm-mark) receives its options as they are, such as a chart with its own data, an axis or an interactor.

Shapes made of shapes are **expanded** once per group when the flow renders, after every step has run, and again only if their rows or a [signal](/docs/core/signals) they read changed.

## _cm_.primitive(_draw_) {#cm-primitive}

Returns a shape drawn by the renderer itself. When the flow renders, _draw_ is called for each group with the _renderer_, the indices of the rows to draw, _I_, the channels, _value_, an array per option such as _value_.r[_i_], the _options_ as given, and the rows, _group_. It draws with the renderer's methods, such as _renderer_.circle({x, y, r}).

```js
const dot = cm.primitive((renderer, I, value) => {
  const {x, y, fill} = value;
  for (const i of I) {
    renderer.circle({x: x[i], y: y[i], r: 3, fill: fill?.[i]});
  }
});

root.data(points).append(dot, {x: (d) => d[0], y: (d) => d[1]});
```

## _cm_.shape(_render[, options]_) {#cm-shape}

Returns a shape made of other shapes. When the flow renders, _render_ is called for each group with a _flow_ whose rows are the indices of the group's rows, the channels, _value_, computed from the options per row, and the _context_ of the flow, such as the scales of a chart, with _context_.options, _context_.group and _context_.index, which group it is. It appends shapes to _flow_, which are drawn where the custom shape is, in its context.

- **overlay** — whether to draw it over everything the flow draws, such as a tip (default `false`).

A function appended as it is is drawn as a _cm_.shape.

```js eval t=example
const label = cm.shape((flow, value) => {
  flow.append(cm.circle, {
    x: (i) => value.x[i],
    y: (i) => value.y[i],
    r: 3,
  });
  flow.append(cm.text, {
    x: (i) => value.x[i],
    y: (i) => value.y[i] - 6,
    text: (i) => value.text[i],
    fontSize: 10,
    textAlign: "center",
  });
});

const letters = await d3.csv("/data/alphabet.csv", d3.autoType);
const alphabet = letters.slice(0, 10);
const renderer = cm.svg({width: 640, height: 240});
const root = cm.flow().renderer(renderer);

root
  .data(alphabet)
  .transform(cm.encode, {x: "letter", y: "frequency"})
  .transform(cm.plane)
  .add(label, {text: (d) => d.datum.letter});

root.render();
document.body.append(renderer.node());
```

## _cm_.mark(_render[, options]_) {#cm-mark}

Returns a mark, which receives its options as they are rather than per row: _render_ is called for each group with a _flow_ whose rows are the indices of the group's rows, the channels bound to the flow, _value_, and the _context_, whose **options** are the options given, such as the mark's own data or encoding, with **group**, the rows, and **index**. What's appended to _flow_ is drawn once; what's nested in its rows, with _flow_.data((_i_) => data), is drawn at each row, such as a chart in each cell of another.

If _render_ returns a flow built from _flow_, its **outlet**, what's appended to the mark goes there, such as a rule in the scales of the chart it made. Otherwise, what's appended to the mark is drawn at each of its rows, as for other shapes.

- **overlay** — whether to draw it over everything the flow draws (default `false`).

Here, a chart of bars is a mark that brings its data and encoding, and returns its chart, so that a rule appended to it is drawn in its scales:

```js eval t=example
const barY = cm.mark(
  (flow, value, {group, options: {data, encode, plane, ...style}}) =>
    flow
      .data((i) => (typeof data === "function" ? data(group[i]) : data))
      .transform(cm.encode, encode)
      .transform(cm.spreadX)
      .transform(cm.stackY)
      .transform(cm.plane, plane)
      .add(cm.rect, style),
);

const alphabet = await d3.csv("/data/alphabet.csv", d3.autoType);
const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .append(barY, {
    data: alphabet,
    encode: {x: "letter", y: "frequency"},
    plane: {y: {tickFormat: "%"}},
  })
  .add(cm.annotate(cm.link), {
    y: d3.mean(alphabet, (d) => d.frequency),
    stroke: "red",
  });

root.render();
document.body.append(renderer.node());
```

Appended to a flow of many rows, with `data: (d) => d.rows`, the same mark draws small multiples; see the [bar chart mark](/examples/bar-chart-mark) example.
