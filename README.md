# Charming

**A nested flow for data-driven drawing, animation and interaction.**

**Charming** is a [free](https://github.com/charming-art/charming/blob/main/License), [open-source](https://github.com/charming-art/charming) JavaScript library for data-driven drawing, animation and interaction, such as generative art and visualization. It's built on one observation: generative art and visualization are both data-driven, the former by data generated procedurally, the latter by data collected from the real world. Charming introduces a new flow model, inspired by [D3](https://d3js.org/)'s selections and [G2](https://github.com/antvis/G2)'s nested view tree, that transforms abstract data into visual data step by step, and nests: a flow can start again in each row of another.

Charming's core module provides the flow, shapes, transforms, transitions and signals, enough to draw anything from data. Its vis layer adds scales, axes, legends, coordinates and interactions as transforms of the same flow. Three renderers draw the result: SVG, Canvas, and the terminal for ASCII art.

<a href="https://charmingjs.org/examples/"><img src="./img/charming-examples.png" alt="Examples of Charming: a streamgraph, a scatterplot matrix, a rose, a Marimekko chart, pies by day, a polar ribbon, a unit chart, a heatmap, a stacked area in the terminal, parallel coordinates, a radar and a population pyramid"></a>

```js
import * as cm from "charmingjs";

const renderer = cm.svg({width: 640, height: 400});
const root = cm.flow().renderer(renderer);

root
  .data(alphabet) // one row per letter
  .transform(cm.encode, {x: "letter", y: "frequency"}) // channels from fields
  .transform(cm.spreadX) // a band per letter
  .transform(cm.plane) // scales, margins and axes
  .add(cm.rect); // a bar per row

root.render();
document.body.append(renderer.node());
```

## Links

- [Introduction](https://charmingjs.org/): the flow, one property at a time
- [Get Started](https://charmingjs.org/docs/get-started): installing, and a first chart
- [Examples](https://charmingjs.org/examples/): charts, animations, interaction and the terminal
- [Docs](https://charmingjs.org/docs/introduction): the core, the vis layer, the renderers and the toolkit
- [Issues](https://github.com/charming-art/charming/issues): bugs, questions and ideas are welcome

## Installing

```sh
npm install charmingjs
```

Charming 0.2 is a new API, and it may still change before 1.0. Version 0.1 and earlier, the creative-coding API of the old site, isn't compatible with it.

## License

Charming is released under the [MIT License](https://github.com/charming-art/charming/blob/main/License).
