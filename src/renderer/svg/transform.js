import {append, drawn, getAttribute, setAttribute} from "./create.js";

// Adds a transform to the current group. Shapes already drawn keep their position, and a clip its
// coordinates, so a group with children, a clipped group (or the root) gets a new nested group. The
// transforms of a group in a frame are joined, and written once, if they changed since the last.
export function transform(renderer, value) {
  let group = renderer._group;
  if (group === renderer._node || drawn(renderer, group) || getAttribute(group, "clip-path") !== null) {
    group = append(renderer, "g", {});
    renderer._group = group;
  }
  // In a frame started by erase, the transforms are joined, and written once as it's rendered.
  const transforms = renderer._transforms;
  if (transforms) {
    const previous = transforms.get(group);
    transforms.set(group, previous ? `${previous} ${value}` : value);
  } else {
    const previous = getAttribute(group, "transform");
    setAttribute(group, "transform", previous ? `${previous} ${value}` : value);
  }
}
