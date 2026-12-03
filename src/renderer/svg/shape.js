// The elements of each shape are kept apart, by the path of the shape in the flow, so that a shape
// drawing more or fewer elements, such as bars filtered, changes only its own: those of the shapes
// after it are reused as they were, rather than shifted onto elements of other kinds and created
// again. They're kept by path rather than by group, so that a shape drawn in another group than in
// the last frame, such as in a row moved by a sort, takes its elements with it.

// Starts a shape, with the elements it drew in the last frame. A shape drawn in parts, such as the
// primitives of a transition, each drawn in a group of its own, goes on where its last part ended.
export function svg$begin({path, parts = false}) {
  const shapes = this._shapes;
  let shape = this._cursors ? shapes.get(path) : null;
  if (!shape) {
    shape = {before: this._shapesBefore?.get(path)?.elements ?? [], k: 0, elements: [], parts};
    shapes.set(path, shape);
  }
  shape.group = this._group;
  this._shape = shape;
  return this;
}

// Ends a shape: the elements it drew in the last frame and not in this one are removed, wherever
// they are, such as in a group without a cursor, or once a shape drawn in parts is drawn, as the
// frame is rendered.
export function svg$end() {
  const shape = this._shape;
  this._shape = null;
  if (shape && !shape.parts && this._cursors) removeUnused(this, shape);
  return this;
}

// Removes the elements a shape drew in the last frame that it didn't draw again, skipped by the
// cursors of their groups.
export function removeUnused(renderer, {before}) {
  for (const node of before) {
    if (renderer._used.has(node) || !node.parentNode) continue;
    const cursor = renderer._cursors.get(node.parentNode);
    if (cursor?.next === node) cursor.next = node.nextSibling;
    node.remove();
  }
}
