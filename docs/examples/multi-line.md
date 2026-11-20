# Multiple Lines

Unemployment by metro division, one line per division, grouped by the z channel of [cm.encode](/docs/vis/encode). After [Observable Plot](https://observablehq.com/@observablehq/plot-multiple-line-chart).

```js eval t=example
const bls = await d3.csv("/data/bls-metro-unemployment.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(bls)
  .transform(cm.encode, {x: "date", y: "unemployment", z: "division"})
  .transform(cm.plane, {y: {grid: true, label: "Unemployment (%)"}})
  .add(cm.lineY);

root.render();
document.body.append(renderer.node());
```
