# Bars to Points

A bar per gender at its mean weight, then a point per person, back and forth. The bars are keyed by gender and the points grouped by it, so each bar splits into equal pieces, one per person, that morph into its points, and the points morph back into the pieces of their bar to merge: two [keyframes](/docs/core/transitions) whose marks are matched by key. After [G2](https://g2.antv.antgroup.com/en/examples/storytelling/storytelling/point-keyframe/).

```js eval t=example
const people = await d3.json("/data/people.json");

const renderer = cm.svg({width: 640, height: 480});
const transition = {duration: 1000, direction: "alternate", iterations: 4};
const root = cm.flow({transition}).renderer(renderer);

function draw() {
  const bars = root.append(cm.keyframe);

  bars
    .data(people)
    .transform(cm.encode, {
      x: "gender",
      y: "weight",
      fill: "gender",
      key: "gender",
    })
    .transform(cm.groupX, {y: "mean"})
    .transform(cm.spreadX)
    .transform(cm.plane)
    .add(cm.rect);

  const dots = root.append(cm.keyframe);

  dots
    .data(people)
    .transform(cm.encode, {
      x: "height",
      y: "weight",
      fill: "gender",
      groupKey: "gender",
    })
    .transform(cm.plane)
    .add(cm.circle, {r: 3, fillOpacity: 0.7});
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
