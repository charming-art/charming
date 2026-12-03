# Bar Chart with a Banner in the Terminal

A bar chart drawn by the vis layer on the [terminal renderer](/docs/renderers/terminal): horizontal bars of `#` cells, colored by an ordinal range of cells, an axis with its grid, and `2023` in a [figlet font](/docs/renderers/terminal#figlet), annotated in data units.

```js eval t=example
const data = [1.9, 1.9, 1.6, 1.0, 0.4, 0.1];
const colors = [
  "#CC4A6A", "#6EBD41", "#D6B152", "#56ADD3", "#AC5ADA", "#7DDEBB",
];

const renderer = cm.terminal({width: 480, height: 300, units: "pixels"});
const root = cm.flow().renderer(renderer);

// The title in the second row; the first is left as room, like a margin.
root.append(cm.text, {
  text: "Bar Chart, Terminal",
  x: 240,
  y: 18,
  textAlign: "center",
  textBaseline: "middle",
});

root
  .data(data)
  .transform(cm.encode, {
    x: (d) => d,
    y: (d, i) => `${i}`,
    fill: (d, i) => `${i}`,
  })
  .transform(cm.spreadY)
  .transform(cm.plane, {
    marginTop: 36,
    x: {domain: [0, 2], grid: true, label: null},
    y: {axis: null},
    fill: {range: colors.map((color) => `cell(#, ${color})`)},
  })
  .add(cm.rect)
  .add(cm.annotate(cm.text), {
    x: 2,
    y: "5",
    text: "2023",
    fontFamily: "figlet",
    textAlign: "end",
    textBaseline: "middle",
  });

root.render();
document.body.append(renderer.node());
```
