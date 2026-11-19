import {setAttribute} from "./create.js";

// Ends a frame started by erase: the elements that weren't reused, such as marks that have exited,
// are removed.
export function svg$render() {
  const cursors = this._cursors;
  if (!cursors) return this;
  // The transforms of the frame are written, once, if they changed, and those of the groups drawn
  // again without one are removed.
  for (const [group, value] of this._transforms) setAttribute(group, "transform", value);
  for (const group of this._groups) if (!this._transforms.has(group)) setAttribute(group, "transform", null);
  this._groups = null;
  this._transforms = null;
  if (!cursors.has(this._node)) cursors.set(this._node, {next: this._node.firstChild});
  for (const {next} of cursors.values()) {
    for (let node = next; node; ) {
      const sibling = node.nextSibling;
      node.remove();
      node = sibling;
    }
  }
  this._cursors = null;
  return this;
}
