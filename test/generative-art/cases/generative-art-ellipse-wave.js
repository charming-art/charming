import * as cm from "../../../src/index.js";

// A checkerboard of ellipses, squeezed toward a line that sweeps left and right, drawn with
// cm.canvas, frame by frame, until its canvas leaves the page.
export function generativeArtEllipseWave() {
  const n = 40;
  const width = 640;
  const size = width / n;
  const renderer = cm.canvas({width, height: width});
  const root = cm.flow().renderer(renderer);
  const node = renderer.node();

  // The cells of the checkerboard where i + j is even.
  const cells = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if ((i + j) % 2 === 0) cells.push([i, j]);
    }
  }

  let frame = 0;

  function draw() {
    const t = Math.sin(frame++ / 120);
    const x0 = size / 2 + ((t + 1) / 2) * (width - size);

    const ellipses = cells.map(([i, j]) => {
      const x = i * size + size / 2;
      const y = j * size * 2 + size;
      const m = x > x0 ? width - x0 : x0;
      const s = 0.1 + (0.9 * Math.abs(x - x0)) / m;
      return {x: (x - x0) * s + x0, y, rx: (size / 2) * 4 * s * s, ry: size};
    });

    root.append(cm.clear, {fill: "#EEEDEA"});
    root.data(ellipses).append(cm.ellipse, {
      x: (d) => d.x,
      y: (d) => d.y,
      rx: (d) => d.rx,
      ry: (d) => d.ry,
      fill: "black",
    });
    root.render();

    // The first frame is drawn before the canvas is on the page.
    if (frame === 1 || node.isConnected) requestAnimationFrame(draw);
  }

  draw();
  return node;
}
