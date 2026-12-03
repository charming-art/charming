# Bubble Sort

A bubble sort, one [keyframe](/docs/core/transitions) per comparison: the bars are keyed by id, so swapped bars trade places, and the pair compared is highlighted. Each step keeps the order of its rows with [cm.spreadX](/docs/vis/data-transforms)'s sort false, so the axis labels the bars by value and its labels slide with them.

```js eval t=example
// The steps of a bubble sort: the order after each comparison, and the
// pair compared.
function bubbleSort(values) {
  const order = values.slice();
  const steps = [{values: order.slice(), compared: []}];
  for (let i = 0; i < order.length - 1; i++) {
    for (let j = 0; j < order.length - 1 - i; j++) {
      if (order[j].value > order[j + 1].value) {
        [order[j], order[j + 1]] = [order[j + 1], order[j]];
      }
      steps.push({
        values: order.slice(),
        compared: [order[j].id, order[j + 1].id],
      });
    }
  }
  steps.push({values: order.slice(), compared: []});
  return steps;
}

const renderer = cm.svg({width: 640, height: 320});
const root = cm.flow({transition: {duration: 240}}).renderer(renderer);

function draw() {
  const values = d3.shuffle(
    d3.range(16).map((id) => ({id, value: 10 + id * 6})),
  );

  const steps = root.data(bubbleSort(values)).append(cm.keyframe);

  steps
    .data((step) =>
      step.values.map((d) => ({
        ...d,
        compared: step.compared.includes(d.id),
      })),
    )
    .transform(cm.encode, {
      x: "value",
      y: "value",
      key: "id",
      fill: (d) => (d.compared ? "compared" : "value"),
    })
    .transform(cm.spreadX, {sort: false})
    .transform(cm.plane, {
      y: {domain: [0, 100]},
      fill: {domain: ["value", "compared"]},
    })
    .add(cm.rect);
}

// Sorts, then sorts a new shuffle a second after the last step.
function play() {
  draw();
  root.render();
  root.finished().then(() => setTimeout(play, 1000));
}

play();
document.body.append(renderer.node());
```
