# Bar Chart Race

The top 12 brands by value, one [keyframe](/docs/core/transitions) per year. Each year sorts its bars by value with [cm.spreadY](/docs/vis/data-transforms)'s sort, and the bars are keyed by name, so they slide to their new ranks, brands entering the top 12 rise in, leaving ones drop out, and the value labels tick between years. After [D3](https://observablehq.com/@d3/bar-chart-race), without its in-between keyframes.

```js eval t=example
const brands = await d3.csv("/data/category-brands.csv", d3.autoType);
const n = 12;
const years = d3.groups(brands, (d) => d.date.getUTCFullYear());

const renderer = cm.svg({width: 640, height: 480});
const transition = {duration: 1000, ease: "linear"};
const root = cm.flow({transition}).renderer(renderer);

// The labels of a bar, at its end: dark, rather than the bar's color, and
// sliding in and out from below with it.
const label = {
  fill: "#333",
  fontSize: 12,
  padding: 6,
  enter: {y: 500},
  exit: {y: 500},
};

function draw() {
  const keyframes = root.data(years).append(cm.keyframe);

  keyframes.append(cm.text, {
    x: 620,
    y: 465,
    text: ([year]) => year,
    textAlign: "end",
    fontSize: 48,
    fontWeight: "bold",
    fill: "#ccc",
  });

  keyframes
    .data(([, rows]) => d3.sort(rows, (d) => -d.value).slice(0, n))
    .transform(cm.encode, {
      x: "value",
      y: "name",
      fill: "category",
      key: "name",
    })
    .transform(cm.spreadY, {padding: 0.1, sort: "-x"})
    // The right margin leaves room for the value labels past the longest
    // bar. Like d3's, the chart ends at the bottom of the SVG, so bars
    // sliding in and out from below are hidden outside it. The x axis
    // rescales each year, as x is resolved per keyframe.
    .transform(cm.plane, {
      marginTop: 30,
      marginLeft: 10,
      marginRight: 70,
      marginBottom: 0,
      resolve: {x: "independent"},
      x: {axis: "top", grid: true, label: null},
      y: {axis: null},
    })
    // Like d3's, bars entering or leaving the top 12 slide in and out from
    // below the chart.
    .add(cm.rect, {fillOpacity: 0.7, enter: {y: 500}, exit: {y: 500}})
    .add(cm.label, {
      ...label,
      position: "inside-right",
      text: "name",
      fontWeight: "bold",
    })
    .add(cm.label, {
      ...label,
      position: "right",
      text: "value",
      format: ",d",
    });
}

// Plays the keyframes, then plays them again a second after they end.
function play() {
  draw();
  root.render();
  root.finished().then(() => setTimeout(play, 1000));
}

play();
document.body.append(renderer.node());
```
