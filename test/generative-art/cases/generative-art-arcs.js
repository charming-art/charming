import * as cm from "../../../src/index.js";

const width = 640;
const background = "#EEEDEA";

// Nested half circles between stops that drift along a line and bounce off each other, drawn with
// cm.canvas, frame by frame, until its canvas leaves the page.
export function generativeArtArcs() {
  const T = [0.01, 0.05, 0.08, 0.1, 0.4, 0.45, 0.5, 0.9, 0.95, 0.99];
  const D = T.map(() => (Math.random() - 0.5) * 0.003);
  const root = cm.flow().renderer(cm.canvas({width, height: width}));
  const node = root.node();

  // Moves the inner stops, which bounce off each other and the ends.
  function update() {
    const n = T.length;
    for (let i = 1; i < n - 1; i++) {
      T[i] += D[i];
      if (T[i] > T[i + 1]) {
        D[i] *= -1;
        D[i + 1] *= -1;
        T[i] = T[i + 1];
      }
      if (T[i] < T[0]) {
        T[i] = T[0];
        D[i] *= -1;
      }
      if (T[i] > T[n - 1]) {
        T[i] = T[n - 1];
        D[i] *= -1;
      }
    }
  }

  // Eight nested half circles, from x1 and x4 in to x2 and x3, above or below the middle, black
  // and the background in turn.
  function halves(x1, x2, x3, x4, top) {
    return Array.from({length: 8}, (_, i) => {
      const d1 = x1 + ((x2 - x1) * i) / 7;
      const d2 = x3 + ((x4 - x3) * (7 - i)) / 7;
      return {x: (d1 + d2) / 2, r: (d2 - d1) / 2, top, fill: i % 2 ? background : "black"};
    });
  }

  let frame = 0;

  function draw() {
    update();
    const X = T.map((t) => t * width);
    const data = [
      ...halves(X[2], X[3], X[6], X[7], true),
      ...halves(X[0], X[1], X[3], X[4], false),
      ...halves(X[1], X[2], X[2], X[3], false),
      ...halves(X[3], X[4], X[5], X[6], true),
      ...halves(X[5], X[6], X[8], X[9], false),
      ...halves(X[6], X[7], X[7], X[8], false),
    ];

    root.append(cm.clear, {fill: background});
    root.data(data).append(cm.arc, {
      x: (d) => d.x,
      y: width / 2,
      r: (d) => d.r,
      startAngle: (d) => (d.top ? -Math.PI / 2 : Math.PI / 2),
      endAngle: (d) => (d.top ? Math.PI / 2 : (3 * Math.PI) / 2),
      fill: (d) => d.fill,
      stroke: "black",
    });
    root.render();

    // The first frame is drawn before the canvas is on the page.
    if (++frame === 1 || node.isConnected) requestAnimationFrame(draw);
  }

  draw();
  return node;
}
