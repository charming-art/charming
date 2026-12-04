# Charming

> A nested flow for data-driven drawing, animation and interaction.

**Charming** is a [free](https://github.com/charming-art/charming/blob/main/License), [open-source](https://github.com/charming-art/charming) JavaScript library for data-driven drawing, animation and interaction, such as generative art and visualization. It's built on one observation: generative art and visualization are both data-driven, typically the former by data generated procedurally and the latter by data collected from the real world.

Charming introduces a new flow model, inspired by [D3](https://d3js.org/)'s selections and [G2](https://github.com/antvis/G2)'s nested view tree, that transforms abstract data into visual data step by step, and nests: a flow can start again in each row of another.

Charming's core module provides the flow, shapes, transforms, transitions and signals, enough to draw anything from data. Its vis layer adds scales, axes, legends, coordinates and interactions as transforms of the same flow. Three renderers draw the result: SVG, Canvas, and the terminal for ASCII art.

<a href="https://charmingjs.org/examples/"><img src="./img/charming-examples.png" alt="Examples of Charming: a streamgraph, a scatterplot matrix, a rose, a Marimekko chart, pies by day, a polar ribbon, a unit chart, a heatmap, a stacked area in the terminal, parallel coordinates, a radar and a population pyramid"></a>

## Installing

```sh
npm install charmingjs
```

## Quick Start

A bar chart of the frequency of letters in English: a flow from data to bars.

<img src="./img/quick-start.png" alt="A bar chart of the frequency of each letter in English, from A to Z" width="640">

```js
import * as cm from "charmingjs";
import * as d3 from "d3";

const alphabet = await d3.csv("https://charmingjs.org/data/alphabet.csv", d3.autoType);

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

## Learn more

- [Why Charming?](https://charmingjs.org/docs/why-charming): the flow, one property at a time
- [Examples](https://charmingjs.org/examples/): charts, animations, interaction and the terminal
- [Docs](https://charmingjs.org/docs/introduction): the core, the vis layer, the renderers and the toolkit
- [Issues](https://github.com/charming-art/charming/issues): bugs, questions and ideas are welcome

## Acknowledgments

Charming builds on the work of others:

- [D3](https://d3js.org/): the selections the flow grows from, and the modules it uses for scales, shapes, colors and eases
- [G2](https://g2.antv.antgroup.com/): the nested view tree, and timing animations with transforms such as stackEnter
- [Observable Plot](https://observablehq.com/plot/): the marks and data transforms, and its rules for titles and margins
- [Vega](https://vega.github.io/vega/) and [Vega-Lite](https://vega.github.io/vega-lite/): the grammar of graphics for the web, and transforms such as fold
- [GoFish](https://gofish.graphics/): layout as an operator, such as spread and stack, and nesting a chart as a mark
- [p5.js](https://p5js.org/): the sketches of generative art, and the noise that cm.noise is ported from

## License

Charming is released under the [MIT License](https://github.com/charming-art/charming/blob/main/License).
