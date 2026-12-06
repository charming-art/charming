# Nightingale Rose

A rose (Nightingale) chart is a column chart in [polar coordinates](/docs/vis/coordinates): [cm.spreadX](/docs/vis/data-transforms) gives each name a band of angle, and the value sets the radius. After [ECharts](https://echarts.apache.org/examples/en/index.html).

```js eval t=example
const data = await d3.csv("/data/rose.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 640});
const root = cm.flow().renderer(renderer);

root
  .data(data)
  .transform(cm.encode, {x: "name", y: "value", fill: "name"})
  .transform(cm.spreadX)
  .transform(cm.polar, {x: {axis: true}, y: {axis: true}})
  .add(cm.wedge);

root.render();
document.body.append(renderer.node());
```
