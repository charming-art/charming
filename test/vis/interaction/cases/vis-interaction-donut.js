import {pie} from "./vis-interaction-pie.js";

// The pie with a hole: the hole is outside every slice, so the pointer in it picks none, unless a
// slice is near enough.
export async function visInteractionDonut() {
  return pie({innerRadius: 0.5});
}
