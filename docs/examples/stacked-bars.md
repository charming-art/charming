# Stacked Bars

Penguins counted per island and species: [cm.groupX](/docs/vis/data-transforms) counts the rows of each island, [cm.spreadX](/docs/vis/data-transforms) lays the islands out in bands, and [cm.stackY](/docs/vis/data-transforms) stacks the species in each band. After [Observable Plot](https://observablehq.com/@observablehq/plot-stacked-bars).

```js eval t=example
const penguins = await d3.csv("/data/penguins.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(penguins)
  .transform(cm.encode, {x: "island", fill: "species"})
  .transform(cm.groupX, {y: "count"})
  .transform(cm.spreadX)
  .transform(cm.stackY)
  .transform(cm.plane)
  .add(cm.rect);

root.render();
document.body.append(renderer.node());
```
