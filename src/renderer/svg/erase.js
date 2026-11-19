// Starts a new frame, such as one of a transition: what's drawn until render reuses the elements
// drawn before, in order, rather than creating them again.
export function svg$erase() {
  this._group = this._node;
  this._stack = [];
  this._cursors = new Map();
  // The clip paths are drawn again, in order, so that each frame reuses their ids.
  this._clips = new Map();
  // The transforms of the groups in this frame, and the groups drawn again, whose transforms from
  // the last frame are removed if they have none in this one.
  this._transforms = new Map();
  this._groups = new Set();
  // The elements of the shapes of the last frame, to be reused by the same shapes, and those of this
  // one; the elements reused or created in this frame.
  this._shapesBefore = this._shapes;
  this._shapes = new Map();
  this._shape = null;
  this._used = new Set();
  return this;
}
