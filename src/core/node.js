import {force} from "./flow/step.js";

// Whether the steps built under a node, as a composite expands, are steps of their own, tracked
// apart, rather than part of its expansion: those built under a mark's outlet, such as a tip
// appended to a chart a mark made, so that a signal they read draws them again, not the chart. The
// shapes a composite makes as it expands, and what's built under them, are part of its expansion.
export function own(node) {
  if (node._expanding !== null) return false;
  return node._mark || node._own;
}

// A node of the tree: the values of a shape for each group, computed by its step, and its children.
// A shared node, from a flow of an array such as flow.data([1, 2]), has one group drawn under every
// parent row.
export function Node(state = null, children = [], parent = null, shared = false) {
  Object.defineProperties(this, {
    _state: {value: state},
    _children: {value: children, writable: true},
    _parent: {value: parent},
    _shared: {value: shared},
    // Whether the steps built under it are its own, as its parent's, and whether it's a mark, whose
    // outlet takes what's appended to it.
    _own: {value: parent ? own(parent) : true},
    _mark: {value: false, writable: true},
    // The shapes that a composite shape made for each group, when the tree was expanded, the rows
    // they were made for, and the entry that records what the expansion read.
    _made: {value: null, writable: true},
    _expanded: {value: null, writable: true},
    _expansion: {value: null, writable: true},
    // The group a composite shape is making shapes for, as it expands, if it is.
    _expanding: {value: null, writable: true},
    // Where the shapes appended to a mark go, for each of its groups, if it returned an outlet.
    _outlets: {value: null, writable: true},
  });
}

Object.defineProperty(Node.prototype, "_data", {
  get() {
    return this._state ? force(this._state) : null;
  },
});
