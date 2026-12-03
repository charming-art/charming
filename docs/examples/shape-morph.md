# Shape Morph

One mark, keyed a, morphing from a rect into a circle, a triangle and a star, and back: [shapes](/docs/core/shapes) of different types with the same key [morph](/docs/core/transitions) through their outlines.

```js eval t=example
// A star's points, for a polygon.
function star(cx, cy, outer, inner, n = 5) {
  const X = [];
  const Y = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / (n * 2)) * 2 * Math.PI - Math.PI / 2;
    X.push(cx + r * Math.cos(a));
    Y.push(cy + r * Math.sin(a));
  }
  return {x: X, y: Y};
}

const renderer = cm.svg({width: 400, height: 400});
const root = cm.flow({transition: {duration: 1000}}).renderer(renderer);

const shapes = [
  () =>
    root.append(cm.rect, {
      x: 100,
      y: 100,
      width: 200,
      height: 200,
      fill: "steelblue",
      key: "a",
    }),
  () =>
    root.append(cm.circle, {
      x: 200,
      y: 200,
      r: 110,
      fill: "orange",
      key: "a",
    }),
  () =>
    root.append(cm.triangle, {
      x: 200,
      y: 70,
      x1: 330,
      y1: 310,
      x2: 70,
      y2: 310,
      fill: "seagreen",
      key: "a",
    }),
  () => {
    // A polygon takes its points from a function: an array option would
    // give one value per row.
    const {x, y} = star(200, 210, 140, 60);
    root.append(cm.polygon, {
      x: () => x,
      y: () => y,
      fill: "crimson",
      key: "a",
    });
  },
];

let i = 0;
shapes[i]();
root.render();

// Draws the next shape 600ms after the last morph ends.
function step() {
  setTimeout(() => {
    i = (i + 1) % shapes.length;
    shapes[i]();
    root.render();
    root.finished().then(step);
  }, 600);
}

step();
document.body.append(renderer.node());
```
