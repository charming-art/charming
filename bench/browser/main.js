import * as d3 from "d3";
import {countWrites, run, scenarios} from "../scenarios.js";

// The benchmark of redrawing in a browser, opened by run.js, or by hand: each scenario in Charming and
// in Vega-Lite, each update timed until the page is laid out again, as the layout is forced after it.
// Painting isn't timed. The results are shown, and kept in window.results for run.js.

const load = (file) => d3.csv(`/test/data/${file}`, d3.autoType);

countWrites();

window.results = (async () => {
  const status = document.querySelector("#status");
  const results = [];
  for (const scenario of scenarios) {
    status.textContent = `Running ${scenario.name}…`;
    results.push(...(await run(scenario, load, () => document.body.offsetHeight)));
  }
  status.textContent = "Done.";
  const pre = document.createElement("pre");
  pre.textContent = JSON.stringify(results, null, 2);
  document.body.append(pre);
  return results;
})();
