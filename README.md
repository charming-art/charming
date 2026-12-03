# Charming

**Draw anything from data, with one flow: for generative art and for visualization.**

**Charming** is a [free](https://github.com/charming-art/charming/blob/main/License), [open-source](https://github.com/charming-art/charming) JavaScript library built on one idea: a _flow_. Data goes through transforms into shapes, and a flow can start again in each row of another, so flows nest into a tree. Its core draws anything from data: dots, waves, fire, a sunflower. Its vis layer adds scales, axes, legends and layouts as transforms of the same flow, so a chart is as short as in a grammar of graphics, and stays as open as [D3](https://d3js.org/). The same flow draws on SVG, Canvas and the terminal, animates with transitions, and responds to signals.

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
