import {Flow} from "./index.js";
import {Node} from "../node.js";
import {isColor} from "../color.js";
import {expandNode} from "./render.js";
import {depend, lazy, step} from "./step.js";
import {isIndexGroup, nestRow} from "./indices.js";

// Whether a string option names a bound channel. Like cm.encode, a color for fill or stroke is a
// constant, even if a channel has its name.
function isChannel(key, value, channels) {
  if (typeof value !== "string" || !channels || !Object.hasOwn(channels, value)) return false;
  return !((key === "fill" || key === "stroke") && isColor(value));
}

// The states of a mark as it appears, enters or exits, such as enter: {y: 200, delay: 100}, are
// channels of their own, enterY and enterDelay, so that they move with their rows like any other.
// Appear: true is a channel of its own too, which reuses the enter state on the first render.
const states = new Set(["appear", "enter", "exit"]);

function isState(key, value) {
  return states.has(key) && value !== null && typeof value === "object" && !Array.isArray(value);
}

function flatten(options) {
  const entries = [];
  for (const [key, value] of Object.entries(options)) {
    if (!isState(key, value)) entries.push([key, value]);
    else for (const name in value) entries.push([key + name[0].toUpperCase() + name.slice(1), value[name]]);
  }
  return entries;
}

// Options whose values are functions themselves, such as the format of a text or an easing, rather
// than functions of each row, or strings that aren't the names of channels, such as the d3 format
// "x" of a text, rather than the values of a channel x.
const functions = new Set(["format", "ease", "appearEase", "enterEase", "exitEase"]);

// Channels are plain arrays, even for typed array data, so they can hold any value. A string that
// names a bound channel takes its values, such as {y: "v2"}; other strings are constants. An array
// gives a value per row, by its position, or for a group of indices, such as of the flow a composite
// shape draws into, at the index of the row, such as r: value.r.
export function valueOf(data, options, channels, indices) {
  const values = flatten(options).map(([key, value]) => {
    if (value !== null && typeof value === "object" && value.preserve) return [key, value];
    if (!functions.has(key) && isChannel(key, value, channels)) {
      return [key, Array.from(data, (d) => d[value])];
    }
    if (Array.isArray(value)) return [key, Array.from(data, (d, i) => value[indices ? indices[i] : i])];
    const v = typeof value === "function" && !functions.has(key) ? value : () => value;
    const V = Array.from(data, (d, i) => v(d, i, data));
    return [key, V];
  });
  return Object.fromEntries(values);
}

function rowsOf(value, group) {
  const n = group.length;
  const rows = new Array(n);
  for (let i = 0; i < n; i++) {
    const row = (rows[i] = {});
    for (const key in value) row[key] = Array.isArray(value[key]) ? value[key][i] : value[key];
    row.datum = group[i];
  }
  return rows;
}

export function flow$append(render, options = {}) {
  if (typeof render !== "function") throw new Error(`invalid shape: ${render}`);
  // Each branch nests under its own shape, so a joined flow is split first.
  if (this._join) throw new Error("Split a joined flow before appending into it: const [a, b] = flow.");
  const flow = this._data ? this : this.data(nestRow);
  const node = appendNode(flow, render, options);
  // A shape marked overlay, such as a tip, is drawn over everything the flow draws, after it.
  if (render.overlay) Object.defineProperty(node, "_overlay", {value: true});
  this._parent._children.push(node);
  // What's appended to a mark goes to its outlet, once it's expanded.
  if (render.raw) {
    const state = lazy(this._context, outlet(node, flow));
    node._mark = true;
    Object.defineProperty(node, "_appended", {value: state});
    return new Flow(state, rows, node, this._context);
  }
  const state = step(this._context, () => ({groups: flow._groups, values: null, branches: null}), node);
  return new Flow(state, null, node, this._context);
}

// The data of the flow of what's appended to a mark: groups of their own, those of its outlet, or
// one for each row of the mark.
const rows = nestRow;

// The rows of what's appended to a mark, which is expanded for them, before the tree is drawn: the
// groups of its outlets, numbered across its groups, with their contexts, such as the scales of the
// chart it made; or, without an outlet, a group for each row of the mark, as for other shapes.
function outlet(node, flow) {
  return () => {
    expandNode(node, flow._context);
    depend(node._expansion);
    const outlets = node._outlets;
    if (!outlets) return {groups: flow._groups.flatMap((group) => group.map(rows)), values: null, branches: null};
    // The groups are appended one by one, as push(...groups) would overflow the stack for many rows.
    const groups = [];
    const values = [];
    for (const outlet of outlets) {
      if (!outlet) continue;
      for (const group of outlet.groups) groups.push(group);
      for (const value of outlet.values) values.push(value);
    }
    return {groups, values: values.some((value) => value) ? values : null, branches: null};
  };
}

// The node of a shape added to a flow, whose values for each group are computed when it's needed. A
// flow of an array has one group, drawn under every parent row; a flow of a function, such as
// flow.data((d) => d.children), has one group per parent row, across the parent's groups.
function appendNode(flow, render, options) {
  const state = step(
    flow._context,
    () => {
      const groups = flow._groups;
      const data = flow._values;
      // A shape marked raw, such as an axis, receives its options as they are, not per datum.
      const empty = render.raw || Object.keys(options).length === 0;
      return groups.map((group, j) => {
        const context = data?.[j];
        const bound = context?.value;
        const I = context?.I ?? group.map((_, i) => i);
        // A context may project the values of the shapes added to it, such as positions in other
        // coordinates mapped to the screen; it decides which shapes it projects.
        const project = (value) => (context?.project ? context.project(value, render, context, options) : value);
        if (empty) return {I, render, options, value: project({...bound}), group, context};
        // A context may resolve the options of the shapes added to it, such as a context whose
        // strings name the fields of its data.
        const resolved = context?.resolve ? context.resolve(options, context) : options;
        const value = valueOf(
          bound ? rowsOf(bound, group) : group,
          resolved,
          bound,
          isIndexGroup(group) ? group : undefined,
        );
        // The rows drawn are those that pass the filter option, if any, keeping their indices.
        const F = value.filter;
        const drawn = F ? I.filter((i) => F[i]) : I;
        return {I: drawn, render, options, value: project({...bound, ...value}), group, context};
      });
    },
    flow._parent,
  );
  return new Node(state, [], flow._parent, typeof flow._data !== "function");
}
