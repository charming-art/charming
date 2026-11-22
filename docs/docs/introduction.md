# What is Charming?

Charming is a JavaScript library for drawing from data, generative art and visualization alike. Its one model: data flows through transforms into shapes, and flows nest. The core draws anything; the vis layer builds charts on it.

```js
root
  .data(rows) //                           data
  .transform(cm.encode, {x: "a", y: "b"}) // channels
  .transform(cm.stackY) //                 data and space transforms
  .transform(cm.plane) //                  coordinates: scales, axes, legends
  .add(cm.rect) //                         shapes
  .append(cm.g) //                         a flow in each row…
  .data((d) => d.children); //             …with that row's data
```

## The layers

**Core** (`src/core`): the flow and its shapes.
- A [flow](/docs/core/flow) is a lazy tree of steps. Building it records them, and [rendering](/docs/core/flow) runs them.
- [Shapes](/docs/core/shapes) are primitives such as `cm.rect`, `cm.circle`, `cm.text` and `cm.g`, plus [custom shapes](/docs/core/custom-shapes), which can be whole charts.
- [Signals](/docs/core/signals) re-run what reads them.
- [Transitions](/docs/core/transitions) animate one render into the next.
- The core knows nothing about charts. [Transforms](/docs/core/transforms) such as `cm.fit` and `cm.scale` place generative art.

**Vis** (`src/vis`): charts, as transforms and shapes on the core.
- [`cm.encode`](/docs/vis/encode) binds channels.
- [Data transforms](/docs/vis/data-transforms) group, bin, stack, spread and fold rows.
- [Coordinates](/docs/vis/coordinates) (`cm.plane`, `cm.polar`) resolve scales.
- [Marks](/docs/vis/marks) and [guides](/docs/vis/guides) draw.
- [Interaction](/docs/vis/interaction) sets selections.

**Renderers** draw the shapes: [SVG](/docs/renderers/svg), [Canvas](/docs/renderers/canvas), [WebGL](/docs/renderers/webgl) and the [terminal](/docs/renderers/terminal).

## The ideas

- **Composition is nesting.** A flow appended to a row is drawn in that row's frame. Bands give facets, points give glyphs, and nesting again gives mosaics. Layers are [`flow.branch`](/docs/core/flow).
- **A chart is a mark.** [`cm.mark`](/docs/core/custom-shapes) wraps a flow as a shape, so charts compose like shapes.
- **Animation is a diff.** With a transition, each render animates from the last: shapes match by key, enter and exit, and split or merge by group key.
- **Interaction is data.** A selection is a value that flows read, and rendering again re-runs what read it.

The [intro](/) walks through each idea with examples and compares it with Vega-Lite, GoFish and Plot.
