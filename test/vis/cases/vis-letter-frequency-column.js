import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// Plot's letterFrequencyColumn: the vertical bar chart of the letters of visLetterFrequencyBar.
export const visLetterFrequencyColumn = withSVG(async () => {
  const alphabet = await d3.csv("data/alphabet.csv", d3.autoType);
  return renderFlow(
    (root) => {
      root
        .data(alphabet)
        .transform(cm.encode, {x: "letter", y: "frequency"})
        .transform(cm.spreadX)
        .transform(cm.plane)
        .add(cm.rect);
    },
    {width: 640, height: 400},
  );
});
