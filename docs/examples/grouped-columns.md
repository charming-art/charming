# Grouped Columns

The population of each state by age. [cm.spreadX](/docs/vis/data-transforms) gives each state a band, and [cm.stackX](/docs/vis/data-transforms) splits that band among the ages, so the columns sit side by side. After Observable Plot's grouped bar chart.

```js eval t=example
const data = await d3.csv("/data/population-state-age.csv", d3.autoType);
const ages = Array.from(new Set(data.map((d) => d.age)));

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(data)
  .transform(cm.encode, {x: "state", y: "population", fill: "age"})
  .transform(cm.spreadX)
  .transform(cm.stackX, {order: ages})
  .transform(cm.plane, {y: {tickFormat: "s"}})
  .add(cm.rect);

root.render();
document.body.append(renderer.node());
```
