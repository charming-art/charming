// Opens every page of the built docs in Chrome and reports the pages whose
// examples fail: console errors, example error boxes, or live blocks that draw
// nothing. With --thumbnails, also saves a screenshot of each example's output
// as docs/public/examples/<slug>.png, for the examples page.
//
// Usage: pnpm docs:build && pnpm docs:preview, then, in another terminal,
//   node script/check-docs.js [--thumbnails] [--url http://localhost:4173] [slug…]
// Set CHROME to use a Chrome other than the installed one.

import {chromium} from "playwright-core";
import {readdirSync, statSync} from "node:fs";
import {join, relative} from "node:path";
import {sections} from "../docs/examples/examples.js";

const args = process.argv.slice(2);
const thumbnails = args.includes("--thumbnails");
const url = args.includes("--url") ? args[args.indexOf("--url") + 1] : "http://localhost:4173";
const only = args.filter((d, i) => !d.startsWith("--") && args[i - 1] !== "--url");

const slugs = sections.flatMap((d) => d.examples.map((d) => d.slug));
const pages = [
  "/",
  "/examples/",
  ...markdown("docs/docs").map((d) => `/docs/${d}`),
  ...slugs.map((d) => `/examples/${d}`),
];

function markdown(dir) {
  return readdirSync(dir, {recursive: true})
    .filter((d) => d.endsWith(".md") && !d.startsWith("toolkit") && d !== "why-charming.md")
    .filter((d) => statSync(join(dir, d)).isFile())
    .map((d) => relative(".", d).replace(/\.md$/, ""));
}

const browser = await chromium.launch(
  process.env.CHROME ? {executablePath: process.env.CHROME, headless: true} : {channel: "chrome", headless: true},
);
const page = await browser.newPage({viewport: {width: 1280, height: 900}, deviceScaleFactor: 2});
let failures = 0;

for (const path of only.length ? only.map((d) => (d.startsWith("/") ? d : `/examples/${d}`)) : pages) {
  const errors = [];
  // Missing files are reported by their URL, rather than by the console's message.
  const onConsole = (m) => m.type() === "error" && !/^Failed to load resource/.test(m.text()) && errors.push(m.text());
  const onError = (error) => errors.push(String(error));
  const onResponse = (response) => response.status() >= 400 && errors.push(`${response.status()} ${response.url()}`);
  page.on("console", onConsole);
  page.on("pageerror", onError);
  page.on("response", onResponse);
  await page.goto(url + path, {waitUntil: "networkidle"});
  await page.waitForTimeout(1500); // data loads, first frames
  const result = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll(".genji-error")].map((d) => d.textContent);
    // A live block is followed by its output; count the ones that drew nothing.
    const cells = [...document.querySelectorAll(".genji-cell")];
    const empty = cells.filter((d) => !d.querySelector("svg, canvas, img, pre, input, form, span, div")).length;
    return {boxes, cells: cells.length, empty};
  });
  page.off("console", onConsole);
  page.off("pageerror", onError);
  page.off("response", onResponse);
  const problems = [...result.boxes, ...errors];
  if (result.empty) problems.push(`${result.empty} of ${result.cells} live blocks drew nothing`);
  if (problems.length) (failures++, console.log(`✗ ${path}\n  ${problems.join("\n  ")}`));
  else console.log(`✓ ${path} (${result.cells} live blocks)`);

  if (thumbnails && path.startsWith("/examples/") && path !== "/examples/") {
    const slug = path.slice("/examples/".length);
    const node = await page.$(".genji-cell :is(svg, canvas)");
    if (node) await node.screenshot({path: `docs/public/examples/${slug}.png`});
    else console.log(`  no output to screenshot for ${slug}`);
  }
}

await browser.close();
if (failures) (console.log(`\n${failures} pages failed`), process.exit(1));
