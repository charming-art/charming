import {append} from "./create.js";

export function svg$save() {
  const group = append(this, "g", {});
  // A group reused from the last frame starts at its first child, so that render removes what isn't
  // drawn in it again, even if nothing is.
  if (this._cursors && !this._cursors.has(group)) this._cursors.set(group, {next: group.firstChild, n: 0});
  this._stack.push(this._group);
  this._group = group;
}
