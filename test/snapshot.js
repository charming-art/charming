import "./install-canvas-mock.js";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import beautify from "js-beautify";
import {test, expect, vi} from "vitest";

// Loads data files such as d3.csv("data/alphabet.csv") from this folder.
vi.stubGlobal("fetch", async (path) => new Response(await readFile(new URL(path, import.meta.url))));

const TYPE_TEXT = 3;

function cleanWhitespace(root) {
  if (!(root instanceof Node)) return root;
  const walker = document.createTreeWalker(root);
  const removeNodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    switch (node.nodeType) {
      case TYPE_TEXT: {
        const text = node.data.trim();
        node.data = text;
        if (text === "") {
          removeNodes.push(node);
        }
      }
    }
  }
  for (const node of removeNodes) node.remove();
  return root;
}

function isCanvas(node) {
  return node instanceof HTMLCanvasElement;
}

// A standalone SVG document, such as the node of an SVG renderer, is stored as an .svg file.
function isSVG(node) {
  return node instanceof SVGSVGElement && node.hasAttribute("xmlns");
}

function format(node) {
  if (isCanvas(node)) return [node.toString(), "txt"];
  if (isSVG(node))
    return [beautify.html(node.outerHTML, {indent_size: 2, inline: ["title", "tspan", "span", "a", "i"]}), "svg"];
  return [cleanWhitespace(node), "html"];
}

// Numbers to 12 significant digits, so that a snapshot made on one platform matches on another,
// whose Math.sin or Math.cos may differ in the last bit, such as an ARM Mac and x86 Linux.
function rounded(string) {
  return string.replace(/-?\d+\.\d+(?:e[-+]?\d+)?/g, (d) => `${+(+d).toPrecision(12)}`);
}

// Whether a snapshot that's a string, such as an SVG document, matches its file up to rounding.
async function matchesRounded(value, url) {
  if (typeof value !== "string") return false;
  const stored = await readFile(url, "utf8").catch(() => null);
  return stored !== null && rounded(stored) === rounded(value);
}

// Snapshots are written to ./output/ next to the calling spec file.
export function snapshot(cases) {
  const hasOnly = Object.values(cases).some((fn) => fn.only);
  const filtered = hasOnly ? Object.fromEntries(Object.entries(cases).filter(([, fn]) => fn.only)) : cases;
  for (const [name, fn] of Object.entries(filtered)) {
    test(`${name} should match snapshot`, async () => {
      const [value, ext] = format(await fn());
      const path = `./output/${name}.${ext}`;
      // The path is next to the spec file, as toMatchFileSnapshot resolves it.
      if (await matchesRounded(value, new URL(path, pathToFileURL(expect.getState().testPath)))) return;
      await expect(value).toMatchFileSnapshot(path);
    });
  }
}
