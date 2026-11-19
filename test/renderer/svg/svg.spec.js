import assert from "node:assert";
import {test} from "vitest";
import * as cm from "../../../src/index.js";

function markup(renderer) {
  return renderer.node().innerHTML;
}

test("cm.svg(options) returns a renderer with a standalone svg node", () => {
  const node = cm.svg({width: 100, height: 50}).node();
  assert.strictEqual(node.tagName, "svg");
  assert.strictEqual(node.getAttribute("xmlns"), "http://www.w3.org/2000/svg");
  assert.strictEqual(node.getAttribute("viewBox"), "0 0 100 50");
});

test("svg.save() and svg.restore() nest groups and remove empty ones", () => {
  const renderer = cm.svg();
  renderer.save();
  renderer.translate(10, 20);
  renderer.circle({x: 0, y: 0, r: 5});
  renderer.restore();
  renderer.save();
  renderer.restore();
  assert.strictEqual(markup(renderer), '<g transform="translate(10,20)"><circle cx="0" cy="0" r="5"></circle></g>');
});

test("svg.translate(x, y) does not move shapes that are already drawn", () => {
  const renderer = cm.svg();
  renderer.save();
  renderer.circle({x: 0, y: 0, r: 5});
  renderer.translate(10, 0);
  renderer.circle({x: 0, y: 0, r: 5});
  renderer.restore();
  assert.strictEqual(
    markup(renderer),
    '<g><circle cx="0" cy="0" r="5"></circle><g transform="translate(10,0)"><circle cx="0" cy="0" r="5"></circle></g></g>',
  );
});

test("svg.restore() without a matching save does nothing", () => {
  const renderer = cm.svg();
  renderer.translate(10, 0);
  renderer.restore();
  renderer.circle({x: 0, y: 0, r: 5});
  assert.strictEqual(markup(renderer), '<g transform="translate(10,0)"><circle cx="0" cy="0" r="5"></circle></g>');
});

test("svg.rect(options) normalizes a negative width and height", () => {
  const renderer = cm.svg();
  renderer.rect({x: 50, y: 40, width: -20, height: -10});
  assert.strictEqual(markup(renderer), '<rect x="30" y="30" width="20" height="10"></rect>');
});

test("svg.path(options) writes arc rotations in degrees and flags as numbers", () => {
  const renderer = cm.svg();
  renderer.path({d: [["M", 0, 0], ["A", 10, 5, Math.PI / 2, true, false, 20, 0], ["Z"]], stroke: "black"});
  assert.strictEqual(markup(renderer), '<path d="M0,0A10,5,90,1,0,20,0Z" fill="none" stroke="black"></path>');
});

test("svg.clear(options) removes what was drawn before", () => {
  const renderer = cm.svg({width: 100, height: 50});
  renderer.circle({x: 0, y: 0, r: 5});
  renderer.clear({fill: "white"});
  assert.strictEqual(markup(renderer), '<rect width="100" height="50" fill="white"></rect>');
});

test("svg.circle(options) replaces the alpha of a color with an explicit opacity, like Canvas", () => {
  const renderer = cm.svg();
  renderer.circle({
    x: 0,
    y: 0,
    r: 5,
    fill: "rgba(255, 0, 0, 0.8)",
    fillOpacity: 0.5,
    stroke: "none",
    strokeOpacity: 0.5,
  });
  renderer.circle({x: 0, y: 0, r: 5, fill: "rgba(255, 0, 0, 0.8)"});
  assert.strictEqual(
    markup(renderer),
    '<circle cx="0" cy="0" r="5" fill="rgb(255, 0, 0)" fill-opacity="0.5" stroke="none" stroke-opacity="0.5"></circle>' +
      '<circle cx="0" cy="0" r="5" fill="rgba(255, 0, 0, 0.8)"></circle>',
  );
});

test("svg.text(options) preserves repeated, leading and trailing spaces, like Canvas", () => {
  const renderer = cm.svg();
  renderer.text({text: " A  B", x: 0, y: 0});
  renderer.text({text: "A B", x: 0, y: 0});
  assert.strictEqual(
    markup(renderer),
    '<text x="0" y="0" font-size="14" style="white-space: pre"> A  B</text><text x="0" y="0" font-size="14">A B</text>',
  );
});

test("cm.svg(options) records which dimensions are auto", () => {
  assert.deepStrictEqual(cm.svg()._props.auto, {width: true, height: true});
  assert.deepStrictEqual(cm.svg({height: 100})._props.auto, {width: true, height: false});
});

test("svg.resize(width, height) resizes the svg and its viewBox", () => {
  const renderer = cm.svg({width: 100, height: 50});
  renderer.resize(300, 60);
  const node = renderer.node();
  assert.strictEqual(node.getAttribute("width"), "300");
  assert.strictEqual(node.getAttribute("height"), "60");
  assert.strictEqual(node.getAttribute("viewBox"), "0 0 300 60");
  assert.deepStrictEqual([renderer._props.width, renderer._props.height], [300, 60]);
});

test("svg.path(options) sets the cap and join of its stroke", () => {
  const renderer = cm.svg({width: 10, height: 10});
  renderer.path({d: "M0,0L5,5L10,0", stroke: "red", strokeCap: "round", strokeJoin: "bevel"});
  const path = renderer.node().querySelector("path");
  assert.strictEqual(path.getAttribute("stroke-linecap"), "round");
  assert.strictEqual(path.getAttribute("stroke-linejoin"), "bevel");
});

test("svg.text(options) rotates text around its position, in radians", () => {
  const renderer = cm.svg({width: 10, height: 10});
  renderer.text({text: "a", x: 5, y: 6, rotate: -Math.PI / 2});
  renderer.text({text: "b", x: 5, y: 6});
  const [a, b] = renderer.node().querySelectorAll("text");
  assert.strictEqual(a.getAttribute("transform"), "rotate(-90,5,6)");
  assert.strictEqual(b.getAttribute("transform"), null);
});

test("svg.erase() and svg.render() reuse the elements drawn before, and remove the ones not drawn again", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const frame = (rects) => {
    renderer.erase();
    for (const x of rects) {
      renderer.save();
      renderer.translate(x, 0);
      renderer.rect({x: 0, y: 0, width: 10, height: 10, fill: x ? "red" : null});
      renderer.restore();
    }
    renderer.render();
  };
  frame([0, 20]);
  const [a, b] = renderer.node().querySelectorAll("rect");
  frame([5, 25, 45]);
  const rects = renderer.node().querySelectorAll("rect");
  // The first two are the same elements, with their new attributes; the third is new.
  assert.strictEqual(rects[0], a);
  assert.strictEqual(rects[1], b);
  assert.strictEqual(a.getAttribute("fill"), "red");
  assert.match(a.parentNode.getAttribute("transform"), /^translate\(5,\s*0\)$/);
  frame([0]);
  assert.strictEqual(renderer.node().querySelectorAll("rect").length, 1);
  assert.strictEqual(renderer.node().querySelector("rect"), a);
  // An attribute no longer given is removed.
  assert.strictEqual(a.getAttribute("fill"), null);
});

test("svg.text({format}) keeps the spaces of the formatted text, like Canvas", () => {
  const renderer = cm.svg({width: 100, height: 100});
  renderer.text({x: 0, y: 0, text: 12, format: (d) => `    ${d}`});
  const text = renderer.node().querySelector("text");
  assert.strictEqual(text.textContent, "    12");
  assert.strictEqual(text.getAttribute("style"), "white-space: pre");
});

test("svg.clip(rect) clips what's drawn next to a rect, in a group of its own, until restore", () => {
  const renderer = cm.svg();
  renderer.save();
  renderer.clip({x: 10, y: 20, width: 30, height: 40});
  renderer.rect({x: 0, y: 0, width: 100, height: 100});
  renderer.restore();
  renderer.rect({x: 0, y: 0, width: 5, height: 5});
  const node = renderer.node();
  const id = node.querySelector("clipPath").id;
  assert.strictEqual(
    markup(renderer),
    `<g><clipPath id="${id}" clipPathUnits="userSpaceOnUse"><rect x="10" y="20" width="30" height="40"></rect></clipPath>` +
      `<g clip-path="url(#${id})"><rect x="0" y="0" width="100" height="100"></rect></g></g>` +
      '<rect x="0" y="0" width="5" height="5"></rect>',
  );
});

test("svg.clip(path) clips to a path at x and y", () => {
  const renderer = cm.svg();
  renderer.save();
  renderer.clip({x: 50, y: 60, d: "M0,-10L10,10L-10,10Z"});
  renderer.circle({x: 50, y: 60, r: 20});
  renderer.restore();
  const path = renderer.node().querySelector("clipPath > path");
  assert.strictEqual(path.getAttribute("d"), "M0,-10L10,10L-10,10Z");
  assert.strictEqual(path.getAttribute("transform"), "translate(50,60)");
});

test("svg.translate(x, y) after svg.clip(shape) nests a group, so that the clip doesn't move", () => {
  const renderer = cm.svg();
  renderer.save();
  renderer.clip({x: 0, y: 0, width: 10, height: 10});
  renderer.translate(5, 5);
  renderer.rect({x: 0, y: 0, width: 10, height: 10});
  renderer.restore();
  const rect = renderer.node().querySelector("g > rect");
  assert.strictEqual(rect.parentNode.getAttribute("transform"), "translate(5,5)");
  assert.ok(rect.parentNode.parentNode.hasAttribute("clip-path"));
  assert.ok(!rect.parentNode.hasAttribute("clip-path"));
});

test("svg.clip(shape) shares a clip path between clips of the same shape, with ids that stay across frames", () => {
  const renderer = cm.svg();
  const frame = () => {
    renderer.erase();
    for (let i = 0; i < 3; i++) {
      renderer.save();
      renderer.clip({x: 0, y: 0, width: 10, height: 10});
      renderer.rect({x: i, y: 0, width: 10, height: 10});
      renderer.restore();
    }
    renderer.render();
    return Array.from(renderer.node().querySelectorAll("[clip-path]"), (g) => g.getAttribute("clip-path"));
  };
  const first = frame();
  assert.strictEqual(renderer.node().querySelectorAll("clipPath").length, 1);
  assert.strictEqual(new Set(first).size, 1);
  assert.deepStrictEqual(frame(), first);
  assert.strictEqual(renderer.node().querySelectorAll("clipPath").length, 1);
});

test("cm.svg() renderers name their clip paths apart", () => {
  const ids = [cm.svg(), cm.svg()].map((renderer) => {
    renderer.clip({x: 0, y: 0, width: 10, height: 10});
    return renderer.node().querySelector("clipPath").id;
  });
  assert.notStrictEqual(ids[0], ids[1]);
});

test("svg.text(options) paints the stroke under the fill with paintOrder stroke, such as a halo", () => {
  const renderer = cm.svg();
  renderer.text({text: "a", x: 0, y: 0, fill: "black", stroke: "white", paintOrder: "stroke"});
  renderer.text({text: "b", x: 0, y: 0, fill: "black", stroke: "white"});
  const [halo, plain] = renderer.node().querySelectorAll("text");
  assert.strictEqual(halo.getAttribute("paint-order"), "stroke");
  assert.strictEqual(plain.getAttribute("paint-order"), null);
});

test("svg.render() removes what was drawn in a group before, if nothing is drawn in it again", () => {
  const renderer = cm.svg({width: 100, height: 100});
  renderer.save();
  renderer.translate(10, 10);
  renderer.rect({x: 0, y: 0, width: 10, height: 10});
  renderer.restore();
  renderer.erase();
  renderer.save();
  renderer.restore();
  renderer.render();
  assert.strictEqual(renderer.node().querySelectorAll("rect").length, 0);
});

test("svg.erase() and svg.render() write only what changed, without reading the DOM back", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const frame = (draw) => {
    renderer.erase();
    draw();
    renderer.render();
  };
  const writes = [];
  const set = Element.prototype.setAttribute;
  const get = Element.prototype.getAttribute;
  frame(() => renderer.rect({x: 1, y: 2, width: 3, height: 4, fill: "red"}));
  Element.prototype.setAttribute = function (k, v) {
    writes.push(k);
    return set.call(this, k, v);
  };
  let reads = 0;
  Element.prototype.getAttribute = function (k) {
    reads++;
    return get.call(this, k);
  };
  try {
    frame(() => renderer.rect({x: 1, y: 2, width: 3, height: 5, fill: "red"}));
  } finally {
    Element.prototype.setAttribute = set;
    Element.prototype.getAttribute = get;
  }
  assert.deepStrictEqual(writes, ["height"]);
  assert.strictEqual(reads, 0);
});

test("svg.render() removes the attributes, the transforms and the texts of elements that no longer have them", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const frame = (draw) => {
    renderer.erase();
    draw();
    renderer.render();
  };
  frame(() => {
    renderer.save();
    renderer.translate(10, 20);
    renderer.rotate(Math.PI / 2);
    renderer.rect({x: 0, y: 0, width: 5, height: 5, fill: "red"});
    renderer.restore();
    renderer.text({text: "a", x: 0, y: 0});
  });
  const g = renderer.node().querySelector("g");
  assert.match(g.getAttribute("transform"), /^translate\(10,\s*20\) rotate\(90\)$/);
  // The same transforms are joined as they were, not added to, and not written again.
  const set = Element.prototype.setAttribute;
  const remove = Element.prototype.removeAttribute;
  let writes = 0;
  Element.prototype.setAttribute = function (...args) {
    writes++;
    return set.apply(this, args);
  };
  Element.prototype.removeAttribute = function (...args) {
    writes++;
    return remove.apply(this, args);
  };
  try {
    frame(() => {
      renderer.save();
      renderer.translate(10, 20);
      renderer.rotate(Math.PI / 2);
      renderer.rect({x: 0, y: 0, width: 5, height: 5, fill: "red"});
      renderer.restore();
      renderer.text({text: "a", x: 0, y: 0});
    });
  } finally {
    Element.prototype.setAttribute = set;
    Element.prototype.removeAttribute = remove;
  }
  assert.strictEqual(writes, 0);
  assert.match(g.getAttribute("transform"), /^translate\(10,\s*20\) rotate\(90\)$/);
  // Then without the transform, the fill or the same text.
  frame(() => {
    renderer.save();
    renderer.rect({x: 0, y: 0, width: 5, height: 5});
    renderer.restore();
    renderer.text({text: "b", x: 0, y: 0});
  });
  const rect = renderer.node().querySelector("rect");
  assert.strictEqual(rect.parentNode.getAttribute("transform"), null);
  assert.strictEqual(rect.getAttribute("fill"), null);
  assert.strictEqual(renderer.node().querySelector("text").textContent, "b");
});

test("svg.begin(shape) and svg.end() reuse the elements of each shape, so that a shape drawing more or fewer changes only its own", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const frame = (bars, shapes = ["bars", "dots"]) => {
    renderer.erase();
    if (shapes.includes("bars")) {
      renderer.begin({path: "/0"});
      for (let i = 0; i < bars; i++) renderer.rect({x: i, y: 0, width: 1, height: 1});
      renderer.end();
    }
    if (shapes.includes("dots")) {
      renderer.begin({path: "/1"});
      for (let i = 0; i < 3; i++) renderer.circle({x: i, y: 5, r: 1});
      renderer.end();
    }
    renderer.render();
  };
  renderer.begin({path: "/0"});
  for (let i = 0; i < 4; i++) renderer.rect({x: i, y: 0, width: 1, height: 1});
  renderer.end();
  renderer.begin({path: "/1"});
  for (let i = 0; i < 3; i++) renderer.circle({x: i, y: 5, r: 1});
  renderer.end();
  const node = renderer.node();
  const dots = Array.from(node.querySelectorAll("circle"));
  const tags = () => Array.from(node.children, (child) => child.localName).join(" ");
  // Fewer bars: the dots are the same elements.
  frame(1);
  assert.strictEqual(tags(), "rect circle circle circle");
  assert.ok(Array.from(node.querySelectorAll("circle")).every((dot, i) => dot === dots[i]));
  // More bars: new ones go with the bars, before the dots, which are still the same elements.
  frame(5);
  assert.strictEqual(tags(), "rect rect rect rect rect circle circle circle");
  assert.ok(Array.from(node.querySelectorAll("circle")).every((dot, i) => dot === dots[i]));
  // No bars at all: they're removed, and the dots stay.
  frame(0, ["dots"]);
  assert.strictEqual(tags(), "circle circle circle");
  assert.ok(Array.from(node.querySelectorAll("circle")).every((dot, i) => dot === dots[i]));
});

test("svg.end() of a shape that draws nothing in a clip removes what it drew in the last frame", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const frame = (bars) => {
    renderer.erase();
    renderer.save();
    renderer.clip({x: 0, y: 0, width: 50, height: 50});
    renderer.begin({path: "/0"});
    for (let i = 0; i < bars; i++) renderer.rect({x: i, y: 0, width: 1, height: 1});
    renderer.end();
    renderer.restore();
    renderer.begin({path: "/1"});
    renderer.circle({x: 0, y: 5, r: 1});
    renderer.end();
    renderer.render();
  };
  frame(2);
  assert.strictEqual(renderer.node().querySelectorAll("g[clip-path] rect").length, 2);
  frame(0);
  assert.strictEqual(renderer.node().querySelectorAll("g[clip-path] rect").length, 0);
  assert.strictEqual(renderer.node().querySelectorAll("circle").length, 1);
});

test("svg.begin(shape) reuses the elements of a shape drawn in another group, such as a row moved by a sort", () => {
  const renderer = cm.svg({width: 100, height: 100});
  const frame = (rows) => {
    renderer.erase();
    for (const row of rows) {
      renderer.save();
      renderer.begin({path: `/0[${row}]/0`});
      renderer.rect({x: 0, y: 0, width: 1, height: 1, fill: row});
      renderer.end();
      renderer.restore();
    }
    renderer.render();
  };
  frame(["a", "b"]);
  const [a, b] = renderer.node().querySelectorAll("rect");
  frame(["b", "a"]);
  const rects = Array.from(renderer.node().querySelectorAll("rect"));
  assert.deepStrictEqual(
    rects.map((rect) => rect.getAttribute("fill")),
    ["b", "a"],
  );
  assert.strictEqual(rects[0], b);
  assert.strictEqual(rects[1], a);
  assert.strictEqual(renderer.node().querySelectorAll("g").length, 2);
});
