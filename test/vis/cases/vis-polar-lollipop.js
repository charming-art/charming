import * as d3 from "d3";
import * as cm from "../../../src/index.js";
import {renderFlow, withSVG} from "../../helpers.js";

// A radial lollipop chart of the frequencies of English letters: a stick from the inner radius to
// each letter's frequency, a circle at its end, and the letter just past it. cm.link, cm.circle and
// cm.text draw in cm.polar at the points of their rows, as cm.polar projects them: the stick from
// y1, a frequency of 0 at the inner radius, to y; the circle and the letter at y alone, as given
// without y1, rather than in the middle of the stick.
export const visPolarLollipop = withSVG(async () => {
  const alphabet = await d3.csv("data/alphabet.csv", d3.autoType);
  return renderFlow(
    (root) => {
      root
        .data(alphabet)
        .transform(cm.encode, {x: "letter", y: "frequency", y1: () => 0})
        .transform(cm.polar, {innerRadius: 0.2, y: {type: "linear"}})
        .add(cm.link, {stroke: "currentColor", strokeOpacity: 0.4})
        .add(cm.circle, {y: "y", r: 4, fill: "steelblue"})
        .add(cm.text, {
          text: "letter",
          y: (d) => d.y + 14,
          textAlign: "center",
          textBaseline: "middle",
          fontSize: 11,
          fontFamily: "system-ui, sans-serif",
          fill: "currentColor",
        });
    },
    {width: 640, height: 640},
  );
});
