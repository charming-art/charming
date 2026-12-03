import {writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright-core";
import {createServer} from "vite";

// Runs the benchmark in Chrome, headless: serves the repository with Vite, opens the benchmark's
// page, and prints its results, also written to BENCH_OUT as JSON, if given, with the version of the
// browser. It uses the Chrome installed, or the one at CHROME.

const root = fileURLToPath(new URL("../..", import.meta.url));
// The page is isolated across origins, so that performance.now is precise to microseconds rather
// than tenths of a millisecond.
const headers = {"Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp"};
const server = await createServer({root, configFile: false, logLevel: "error", server: {port: 0, headers}});
await server.listen();
const browser = await chromium.launch(
  process.env.CHROME ? {executablePath: process.env.CHROME, headless: true} : {channel: "chrome", headless: true},
);
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 1000}});
  page.on("pageerror", (error) => console.error(error));
  await page.goto(new URL("bench/browser/index.html", server.resolvedUrls.local[0]).href);
  console.log(`Isolated across origins: ${await page.evaluate(() => window.crossOriginIsolated)}`);
  const results = await page.evaluate(() => window.results);
  console.log(`Chrome ${browser.version()}`);
  console.table(results);
  if (process.env.BENCH_OUT) {
    await writeFile(process.env.BENCH_OUT, JSON.stringify({browser: `Chrome ${browser.version()}`, results}, null, 2));
  }
} finally {
  await browser.close();
  await server.close();
}
