import * as d3 from "d3";

// The population by age of the ten most populous states, from Plot's grouped bar chart example.
export async function population() {
  const data = await d3.csv("data/population-state-age.csv", d3.autoType);
  const totals = d3.rollup(
    data,
    (rows) => d3.sum(rows, (d) => d.population),
    (d) => d.state,
  );
  const states = new Set(
    d3
      .sort(totals, ([, v]) => -v)
      .slice(0, 10)
      .map(([state]) => state),
  );
  const ages = Array.from(new Set(data.map((d) => d.age)));
  return {data: data.filter((d) => states.has(d.state)), ages};
}
