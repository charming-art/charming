import * as d3 from "d3";
import * as cm from "../../../src/index.js";

const size = 640;
const period = 2;
const layers = [
  {fill: "#FD9DB9", k: 1},
  {fill: "#FFD7E2", k: 1.38},
  {fill: "#FFF", k: 2.25},
];

// A grid of stars whose arms wobble in a wave that moves across the page, drawn with cm.canvas,
// frame by frame, until its canvas leaves the page.
export function generativeArtStarWobbling() {
  const vector = d3.range(5);
  const grid = d3.scaleBand(vector, [0, size]).padding(0.4);
  const length = grid.bandwidth() / 2;
  const cells = d3.cross(vector, vector, (i, j) => ({x: grid(i) + length, y: grid(j) + length}));
  const angles = d3.range(5).map((i) => ((Math.PI * 2) / 5) * i - Math.PI / 2);
  const root = cm.flow().renderer(cm.canvas({width: size, height: size}));
  const node = root.node();

  // An arm from the center of a star at cx and cy, pointing right and turned by angle later: its
  // outline, thinner and thicker by the wave, and the round tip.
  function arm(cx, cy, angle, {fill, k}, time) {
    const L = (length / k) | 0;
    const X = d3.range(L);
    const H = X.map((x) => {
      const t = x / L / period;
      const x1 = cx + Math.cos(angle) * t * L;
      const y1 = cy + Math.sin(angle) * t * L;
      const a = time / 1200 + 0.005 * x1 + 0.008 * y1;
      return (L / 3) * (0.7 + 0.3 * Math.sin(10 * Math.sin(a)));
    });
    return {
      angle,
      fill,
      X: [...X, ...X.toReversed()],
      Y: [...H, ...H.map((h) => -h).toReversed()],
      tip: L - 1,
      r: H[L - 1],
    };
  }

  let frame = 0;

  function draw(time = 0) {
    root.append(cm.clear, {fill: "rgb(255, 64, 119)"});

    const stars = root.data(cells).append(cm.g, {x: (d) => d.x, y: (d) => d.y});

    const arms = stars
      .data(({x, y}) => layers.flatMap((layer) => angles.map((a) => arm(x, y, a, layer, time))))
      .append(cm.g, {rotate: (d) => d.angle});

    arms.append(cm.polygon, {x: (d) => d.X, y: (d) => d.Y, fill: (d) => d.fill});
    arms.append(cm.circle, {x: (d) => d.tip, y: 0, r: (d) => d.r, fill: (d) => d.fill});

    root.render();

    // The first frame is drawn before the canvas is on the page.
    if (++frame === 1 || node.isConnected) requestAnimationFrame(draw);
  }

  draw();
  return node;
}
