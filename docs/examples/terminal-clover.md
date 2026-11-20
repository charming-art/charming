# Clover in the Terminal

A clover of stars, drawn with the [terminal renderer](/docs/renderers/terminal) in double mode, so each cell is two characters wide and the emoji line up. Each point of the curve is a star at its cell.

```js eval t=example
const cols = 24;
const rows = 24;
const renderer = cm.terminal({cols, rows, mode: "double"});
const root = cm.flow().renderer(renderer);

root
  .data(Array.from({length: 240}, (_, i) => (i / 240) * Math.PI * 2))
  .append(cm.g, {x: cols / 2, y: rows / 2})
  .append(cm.point, {
    x: (t) => 10 * Math.cos(t) * Math.cos(t * 3),
    y: (t) => 10 * Math.sin(t) * Math.cos(t * 3),
    stroke: {ch: "🌟", wide: true},
  });

root.render();
document.body.append(renderer.node());
```
