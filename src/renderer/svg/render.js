import {setAttribute} from "./create.js";
import {removeUnused} from "./shape.js";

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
  // The shapes drawn in parts, such as the primitives of a transition, each in a group of its own,
  // remove the elements they no longer draw once they're all drawn.
  for (const shape of this._shapes.values()) if (shape.parts) removeUnused(this, shape);
  this._cursors = null;
  this._shapesBefore = null;
  this._used = null;
  return this;
}
