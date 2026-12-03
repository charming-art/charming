import {crossfilter} from "./vis-interaction-crossfilter.js";

// The crossfilter of Seattle's weather with transitions: as a brush moves, the blue bars of the
// other histograms grow and shrink to their new counts.
export async function visInteractionCrossfilterTransition() {
  return crossfilter({duration: 250});
}
