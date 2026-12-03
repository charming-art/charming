# Normalized Stack

The annual revenue of the US recording industry by format, as shares of each year with offset "normalize" in [cm.stackY](/docs/vis/data-transforms), ordered by group and reversed, with rules at 0 and 100%. After [Observable Plot](https://observablehq.com/@observablehq/plot-normalized-stack).

```js eval t=example
const riaa = await d3.csv("/data/riaa-us-revenue.csv", d3.autoType);

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(riaa)
  .transform(cm.encode, {
    x: "year",
    y: "revenue",
    z: "format",
    fill: "group",
  })
  .transform(cm.stackY, {
    offset: "normalize",
    order: "fill",
    reverse: true,
  })
  .transform(cm.plane, {
    y: {tickFormat: "%", label: "↑ Annual revenue (%)"},
  })
  .add(cm.areaY)
  .add(cm.annotate(cm.link), {
    data: [0, 1],
    y: (d) => d,
    stroke: "currentColor",
  });

root.render();
document.body.append(renderer.node());
```
