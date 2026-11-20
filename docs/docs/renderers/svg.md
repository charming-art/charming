# SVG

The **SVG** renderer draws shapes as [SVG](https://developer.mozilla.org/en-US/docs/Web/SVG) elements. It draws every [shape](/docs/core/shapes), [clips](/docs/core/shapes#clipping), and supports [transitions](/docs/core/transitions), and its output can be styled, inspected and saved. It's the renderer for charts; for many shapes per frame, use [Canvas](/docs/renderers/canvas) or [WebGL](/docs/renderers/webgl).

```js eval t=example
const penguins = (await d3.csv("/data/penguins.csv", d3.autoType)).filter((d) => d.culmen_length_mm > 0);
const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(penguins)
  .transform(cm.encode, {x: "culmen_length_mm", y: "culmen_depth_mm", fill: "species"})
  .transform(cm.plane, {fill: {legend: true}})
  .add(cm.circle, {r: 3});

root.render();
document.body.append(renderer.node());
```

## _cm_.svg(_[options]_) {#cm-svg}

Returns a renderer that draws into an SVG element. Options:

- **width** — the width in pixels (default `640`).
- **height** — the height in pixels (default `480`).

A width or height that isn't given is **auto**: a transform such as [_cm_.plane](/docs/vis/coordinates) may resize it, such as to fit the rows of a chart.

```js
const renderer = cm.svg({width: 640, height: 400});
```

## _renderer_.node() {#renderer-node}

Returns the SVG element, to add to the page.

```js
document.body.append(renderer.node());
```

## Drawing

A flow built anew, such as for each frame of an animation, draws over what the last one drew, as on Canvas: start the frame with [_cm_.clear](/docs/core/shapes#cm-clear), which on SVG also removes the elements drawn before. When a flow is drawn again, such as for a [signal](/docs/core/signals) or each frame of a transition, the elements each shape drew are kept and only their changed attributes are written, so that they keep their identity, such as for CSS or event listeners. As on Canvas, a **fillOpacity** or **strokeOpacity** replaces the alpha of its color, a text turns around its position in radians, and a path or a stroked text is only filled if given a fill.
