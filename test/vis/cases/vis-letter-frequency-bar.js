import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// Plot's letterFrequencyBar: a horizontal bar chart, on a renderer that cm.plane sizes.
export const visLetterFrequencyBar = withSVG(async () => {
  const alphabet = await d3.csv("data/alphabet.csv", d3.autoType);
  return renderFlow((root) => {
    root
      .data(alphabet)
      .transform(cm.encode, {x: "frequency", y: "letter"})
      .transform(cm.spreadY)
      .transform(cm.plane)
      .add(cm.rect);
  }, {});
});
