// A shape drawn by the renderer itself, such as a circle: draw(renderer, I, value, options, group)
// draws the rows I of a group with the renderer, from their values, such as value.r[i], computed
// from the options for each row. Like Plot's marks, a row isn't drawn, nor what's appended under it,
// if any of the channels named by defined is missing: null, undefined or NaN. They're the channels
// drawn, such as the position and radius of a circle, after prepare, if given, makes them from the
// others, such as a circle's box.
export function primitive(draw, {defined, prepare} = {}) {
  const shape = (renderer, I, value, options, group) => draw(renderer, I, value, options, group);
  shape.builtin = true;
  if (defined)
    shape.defined = (I, value, options) => definedRows(I, prepare ? prepare(value, options) : value, defined);
  return shape;
}

// The rows of I whose channels named by keys, those bound, are defined.
function definedRows(I, value, keys) {
  const V = keys.map((key) => value?.[key]).filter(Array.isArray);
  if (!V.length) return I;
  return I.filter((i) => V.every((V) => V[i] != null && !Number.isNaN(V[i])));
}

// A shape made of other shapes, drawn for the rows of the flow it's added to, in its scales, such as
// a ring or a dot with a label: render(flow, value, context) appends shapes to flow, whose rows are
// the indices of the rows of the group, from their values, such as value.r[i], computed from the
// options for each row. With overlay, it's drawn over everything the flow draws.
export function shape(render, {overlay = false} = {}) {
  const shape = (flow, value, context) => render(flow, value, context);
  if (overlay) shape.overlay = true;
  return shape;
}

// A mark, which receives its options as they are, rather than for each row: render(flow, value,
// context) reads them as context.options, such as its own data, an encoding, a selection or
// settings, with the rows of the group, context.group, and appends shapes to flow, such as a chart
// of its own data, an axis or an interactor. The rows of flow are the indices of the rows of the
// group: what's appended to flow is drawn once, and what's nested in its rows, with flow.data((i) =>
// data), at each row, such as a chart for each row. What's appended to the mark is appended to the
// flow render returns, if any, such as the chart it made; otherwise, to the rows of the mark's
// group. With overlay, it's drawn over everything the flow draws.
export function mark(render, {overlay = false} = {}) {
  const mark = (flow, value, context) => render(flow, value, context);
  mark.raw = true;
  if (overlay) mark.overlay = true;
  return mark;
}
