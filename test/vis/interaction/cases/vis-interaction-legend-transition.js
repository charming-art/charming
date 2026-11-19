import {legendFilter} from "./vis-interaction-legend-filter.js";

// The legend that filters the stacked columns, with transitions: the segments of the ages chosen
// slide down to their new places, and the others shrink away.
export async function visInteractionLegendTransition() {
  return legendFilter({duration: 400});
}
