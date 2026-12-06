# Flow

A **flow** is a tree of data and shapes. Each method records a step, such as data, a transform or a shape, and returns a flow to chain from. Nothing runs as the flow is built: the steps run in the order they were built when the flow is [rendered](#flow-render), or when a later step needs their rows.

```js eval t=example
const renderer = cm.svg({width: 640, height: 640});
const root = cm.flow().renderer(renderer);

root
  .data(Array.from({length: 120}, (_, i) => (i * Math.PI) / 120))
  .transform(cm.bind, {
    x: (t) => Math.cos(t) * Math.cos(t * 3),
    y: (t) => Math.sin(t) * Math.cos(t * 3),
    r: (t) => t,
  })
  .transform(cm.fit, {margin: 30})
  .transform(cm.scale, {r: {range: [8, 15]}})
  .append(cm.circle, {fill: "black"});

root.render();
document.body.append(renderer.node());
```

A flow goes through three kinds of steps:

- **data**, with [_flow_.data](#flow-data), gives the rows.
- **transforms**, with [_flow_.transform](#flow-transform), bind channels to the rows and derive them, such as by [scales](/docs/core/transforms) or the [vis layer](/docs/vis/encode).
- **shapes**, with [_flow_.append](#flow-append), draw the rows, one [shape](/docs/core/shapes) per row, and nest more shapes in them.

## _cm_.flow(_[options]_) {#cm-flow}

Returns a new **root flow**, whose only row is `0`. Set its [renderer](#flow-renderer), build it, then [render](#flow-render) it.

- **transition** — whether to animate from each render to the next: `true` for the defaults, an object of defaults such as `{duration: 500, ease: "linear"}`, or `false` (default). See [Transitions](/docs/core/transitions).

```js
const renderer = cm.svg({width: 200, height: 100});
const root = cm.flow({transition: true}).renderer(renderer);
```

## _flow_.renderer(_[renderer]_) {#flow-renderer}

If _renderer_ is specified, sets the renderer of every flow of the root, such as [_cm_.svg](/docs/renderers/svg)() or [_cm_.canvas](/docs/renderers/canvas)(), and returns this flow. It throws an error for what isn't a renderer, such as `cm.svg` not called. If _renderer_ isn't specified, returns the renderer, `null` by default.

```js
const renderer = cm.svg({width: 200, height: 100});
const root = cm.flow().renderer(renderer);

root.data([1, 2]).renderer(); // renderer
```

## _flow_.node() {#flow-node}

Returns the node of the [renderer](#flow-renderer), such as the svg element of [_cm_.svg](/docs/renderers/svg)(), to put on the page, or `null` without a renderer. It can be called on any flow of the root, and since [_flow_.render](#flow-render) returns the flow, it ends a chain:

```js
const root = cm.flow().renderer(cm.svg({width: 200, height: 100}));

root.append(cm.circle, {x: 100, y: 50, r: 40});

document.body.append(root.render().node());
```

## _flow_.data(_[data]_) {#flow-data}

If _data_ is an iterable, such as an array, a typed array or a set, returns a new flow at the same level whose rows are its values. It throws an error for anything else, such as a number.

```js
root.data([1, 2, 3]).data(); // [[1, 2, 3]]
```

If _data_ is a function, returns a new flow with a group of rows for each row of this flow: _data_ is called with the row (_d_), its index (_i_), its group and this flow, and returns the rows of the group. A function on the root flow is called once, which is how data reads a [signal](/docs/core/signals). Nested in a shape, such as [_cm_.g](/docs/core/shapes#cm-g), each group is drawn under its parent row:

```js eval t=example
const renderer = cm.svg({width: 200, height: 120});
const root = cm.flow().renderer(renderer);

const rows = root
  .data([
    [1, 0, 1, 1],
    [0, 1, 1, 0],
    [1, 1, 0, 1],
  ])
  .append(cm.g, {x: 30, y: (_, i) => i * 30 + 30});

rows
  .data((row) => row)
  .append(cm.circle, {
    x: (_, i) => i * 46,
    y: 0,
    r: 10,
    fill: (d) => (d ? "black" : "#ddd"),
  });

root.render();
document.body.append(renderer.node());
```

An array nested in a shape is one group drawn under every parent row. If _data_ isn't specified, returns the groups of rows of this flow, running the steps they need.

## _flow_.datum(_[datum]_) {#flow-datum}

Equivalent to [_flow_.data](#flow-data)(`[datum]`). If _datum_ isn't specified, returns the groups of this flow.

## _flow_.append(_shape[, options]_) {#flow-append}

Appends a [_shape_](/docs/core/shapes) for each row of this flow and returns a new flow, under that shape, to nest more shapes in. Appended to a shape, it's drawn at each row of the shape, translated by its **x** and **y** and turned by its **rotate**. Each option is a channel, one value per row:

- A **constant** is the same for every row: `fill: "red"`.
- A **function** is called for each row with the datum (_d_), the index (_i_) and the rows: `x: (d) => d * 10`. After channels are bound, such as with [_cm_.bind](/docs/core/transforms#cm-bind), _d_ is the row's channels, such as _d_.x, with _d_.datum.
- An **array** gives one value per row, by its position. In a [composite shape](/docs/core/extensions), the rows of the flow it draws into are the indices of the rows of its group, and an array is read at those indices, such as `r: value.r`.
- A **string** that names a bound channel takes its values, such as `y: "y1"`; other strings, and colors for **fill** and **stroke**, are constants.

The bound channels are drawn too, and options override them. Other options of every shape:

- **filter** — whether to draw each row, such as `(d) => d.value > 0`; the rows drawn keep their indices.
- **clip** — whether to clip the shape to the clip of its context, such as the frame of [_cm_.plane](/docs/vis/coordinates); defaults to the context's.
- **key**, **groupKey**, **enter**, **exit**, **appear**, **delay**, **duration**, **ease** — for [transitions](/docs/core/transitions).

```js
root
  .data([1, 2, 3])
  .append(cm.circle, {
    x: (d) => d * 50,
    y: 50,
    r: (d) => d * 8,
    fill: "steelblue",
  });
```

A joined flow must be [split](#flow-branch) before appending into it.

## _flow_.add(_shape[, options]_) {#flow-add}

Like [_flow_.append](#flow-append), but returns this flow, so that siblings share its rows and channels, such as the marks of a chart. In a [joined](#flow-branch) flow, the shape is added to every branch, such as an axis for all the layers.

```js
root
  .data(data)
  .transform(cm.encode, {x: "date", y: "close"})
  .transform(cm.plane)
  .add(cm.lineY)
  .add(cm.circle, {r: 2});
```

## _flow_.transform(_transform[, ...params]_) {#flow-transform}

Records _transform_ with _params_ and returns a new flow. When it runs, _transform_ is called with the flow, its **contexts** (or `null` before any channels are bound), and _params_, and returns the new contexts, one per group. A context holds the indices of its rows, **I**, the channels, **value**, an array per channel, the rows, **group**, and whatever earlier transforms added, such as scales.

```js
const double = (flow, contexts) =>
  contexts.map((c) => ({
    ...c,
    value: {...c.value, r: c.value.r.map((r) => r * 2)},
  }));

root
  .data([1, 2, 3])
  .transform(cm.bind, {x: (d) => d * 50, y: 50, r: 5})
  .transform(double)
  .append(cm.circle);
```

A context with a **group** of its own replaces the rows, such as one row per bin. A _transform_ may also have **marks**, a function of _params_ returning `[shape, options]` pairs, which are added after it, such as the axes of [_cm_.plane](/docs/vis/coordinates); a pair ending with `{front: true}` is drawn after the shapes added to the flow. See [Transforms](/docs/core/transforms) and the [vis layer](/docs/vis/encode) for the built-in ones.

## _flow_.branch(_...branches_) {#flow-branch}

Builds a pipeline for each of _branches_, a function of this flow returning its flow, and **joins** them: the joined flow holds the contexts of every branch, in order, so that the next transform sees them all, such as [_cm_.plane](/docs/vis/coordinates) sharing scales across layers. [_flow_.add](#flow-add) adds a shape to every branch.

**Destructuring** the joined flow, right away or after more transforms, splits it into one flow per branch, which take their own shapes:

```js eval t=example
const aapl = await d3.csv("/data/aapl.csv", d3.autoType);
const goog = await d3.csv("/data/goog.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 300});
const root = cm.flow().renderer(renderer);

const [a, b] = root
  .branch(
    (flow) =>
      flow.data(aapl).transform(cm.encode, {x: "Date", y: "Close"}),
    (flow) =>
      flow.data(goog).transform(cm.encode, {x: "Date", y: "Close"}),
  )
  .transform(cm.plane);

a.add(cm.lineY, {stroke: "steelblue"});
b.add(cm.lineY, {stroke: "orange"});

root.render();
document.body.append(renderer.node());
```

Each branch must end at the level of this flow. Either every branch or none binds channels. A transform of a joined flow must keep one context per context; nesting data in it, or appending into it, needs a split first.

## _flow_.call(_callback[, ...params]_) {#flow-call}

Calls _callback_ with this flow and _params_, and returns this flow, to reuse a piece of a flow in a chain.

```js
function dots(flow, fill) {
  flow.append(cm.circle, {r: 3, fill});
}

root
  .data(data)
  .transform(cm.bind, {x: (d) => d.x, y: (d) => d.y})
  .call(dots, "red");
```

## _flow_.pipe(_callback[, ...params]_) {#flow-pipe}

Like [_flow_.call](#flow-call), but returns what _callback_ returns, such as the flow it built, so the chain continues from it.

```js
const scatter = (flow) =>
  flow.transform(cm.encode, {x: "x", y: "y"}).transform(cm.plane);

root.data(data).pipe(scatter).add(cm.circle);
```

## _flow_.render() {#flow-render}

Runs the steps of the root, expands its [custom shapes](/docs/core/extensions), draws the tree with the renderer, and returns this flow. It can be called on any flow of the root, and throws an error if no renderer is set.

The tree is kept once drawn: rendering again redraws it, and a [signal](/docs/core/signals) it read redraws what changed on the next frame. Building the flow after it's drawn starts anew, as for each frame of an animation, and draws over the last frame, so a frame usually starts with [_cm_.clear](/docs/core/shapes#cm-clear):

```js eval t=example
const renderer = cm.svg({width: 640, height: 160});
const root = cm.flow().renderer(renderer);
let x = 0;

requestAnimationFrame(function frame() {
  x = (x + 2) % 640;
  root.append(cm.clear, {fill: "white"});
  root.append(cm.circle, {x, y: 80, r: 30, fill: "black"});
  root.render();
  requestAnimationFrame(frame);
});

document.body.append(renderer.node());
```

A render that throws discards what was built, so the next one starts anew.

## _flow_.clear() {#flow-clear}

Drops what the root has built, so that the next render draws only what's built after it, and returns this flow. What was drawn is erased on that render, such as to make every mark [exit](/docs/core/transitions).

```js
root.clear().render(); // draws nothing
```

## _flow_.finished() {#flow-finished}

Returns a promise that resolves when the [transition](/docs/core/transitions) of the last render ends, or its [keyframes](/docs/core/transitions#cm-keyframe), or at once without one.

```js
root.render();
await root.finished();
```
