# Line

The daily closing price of Apple stock: one [cm.lineY](/docs/vis/marks) in [cm.plane](/docs/vis/coordinates), with a y grid. After [Observable Plot](https://observablehq.com/@observablehq/plot-simple-line-chart).

```js eval t=example
const aapl = await d3.csv("/data/aapl.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(aapl)
  .transform(cm.encode, {x: "Date", y: "Close"})
  .transform(cm.plane, {y: {grid: true}})
  .add(cm.lineY);

root.render();
document.body.append(renderer.node());
```
