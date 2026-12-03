# One Square per Penguin

A unit chart of raw data, one square per penguin, from nested [spreads](/docs/vis/data-transforms): cm.spreadX makes a band per island, cm.spreadY with chunk puts each island's penguins in rows of 10, and cm.spreadX again places the penguins of each row side by side inside their island's band.

```js eval t=example
const penguins = await d3.csv("/data/penguins.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(penguins)
  .transform(cm.encode, {x: "island", fill: "species"})
  .transform(cm.spreadX)
  .transform(cm.spreadY, {chunk: 10})
  .transform(cm.spreadX)
  .transform(cm.plane, {y: {axis: null}})
  .add(cm.rect);

root.render();
document.body.append(renderer.node());
```
