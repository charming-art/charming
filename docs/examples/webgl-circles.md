# Circles on WebGL

Ten thousand circles waltzing, drawn with the [WebGL renderer](/docs/renderers/webgl), which batches them into one draw call, so it handles many more than a canvas. The attributes are still computed in JavaScript, on every frame. A reimplementation of Ricky Reusser's [Instanced WebGL Circles](https://observablehq.com/@rreusser/instanced-webgl-circles).

```js eval t=example
const count = 10000;
const width = 640;
const height = 640;
const theta = Array.from({length: count}, (_, i) => (i / count) * Math.PI * 2);
const renderer = cm.webgl({width, height});
const root = cm.flow().renderer(renderer);
let time = 0;

requestAnimationFrame(function frame() {
  time += 0.02;
  const dist = (d) => 0.6 + 0.2 * Math.cos(d * 6.0 + Math.cos(d * 8.0 + time));

  root.clear();
  root.append(cm.clear, {fill: "black"});
  root
    .data(theta)
    .transform(cm.bind, {
      x: (d) => Math.cos(d) * dist(d),
      y: (d) => Math.sin(d) * dist(d),
      r: (d) => 0.2 + 0.12 * Math.cos(d * 9.0 - time * 2.0),
      stroke: (d) => {
        const th = 8.0 * d + time * 2.0;
        const r = 0.6 + 0.4 * Math.cos(th);
        const g = 0.6 + 0.4 * Math.cos(th - Math.PI / 3);
        const b = 0.6 + 0.4 * Math.cos(th - (Math.PI * 2.0) / 3.0);
        return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
      },
    })
    .transform(cm.fit, {margin: 100})
    .transform(cm.scale, {r: {range: [24, 96]}})
    .append(cm.circle, {strokeOpacity: (0.15 * 2000) / count});

  root.render();
  requestAnimationFrame(frame);
});

document.body.append(renderer.node());
```
