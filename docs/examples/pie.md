# Pie

A pie is a stacked bar along x, drawn in [polar coordinates](/docs/vis/coordinates): [cm.stackX](/docs/vis/data-transforms) stacks the values, and cm.polar turns x into angles. After [ECharts](https://echarts.apache.org/examples/en/index.html).

```js eval t=example
const data = await d3.csv("/data/access.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 640});
const root = cm.flow().renderer(renderer);

root
  .data(data)
  .transform(cm.encode, {x: "value", fill: "name"})
  .transform(cm.stackX)
  .transform(cm.polar)
  .add(cm.wedge, {stroke: "white"});

root.render();
document.body.append(renderer.node());
```
