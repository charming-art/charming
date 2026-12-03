import {readFile, writeFile} from "node:fs/promises";
import {join} from "node:path";
import * as d3 from "d3";
import {afterAll, test} from "vitest";
import "../test/install-canvas-mock.js";
import {countWrites, run, scenarios} from "./scenarios.js";

// The benchmark of redrawing in jsdom, run with npm run bench: each scenario in Charming and in
// Vega-Lite, with the time of each update until it's drawn, the phases of Charming's redraws, and the
// writes to the DOM. With BENCH_OUT, the results are written there as JSON. The numbers to report are
// those of a browser, from npm run bench:browser; these are for following changes.

// The data of the tests, such as penguins.csv, from test/data, from the root of the repository, where
// npm run bench runs.
const load = async (file) => d3.csvParse(await readFile(join(process.cwd(), "test/data", file), "utf8"), d3.autoType);

countWrites();

const results = [];

for (const scenario of scenarios) {
  test(scenario.name, async () => {
    results.push(...(await run(scenario, load)));
  });
}

afterAll(async () => {
  console.table(results);
  if (process.env.BENCH_OUT) await writeFile(process.env.BENCH_OUT, JSON.stringify(results, null, 2));
});
