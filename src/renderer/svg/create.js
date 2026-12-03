import {color} from "d3-color";

const namespace = "http://www.w3.org/2000/svg";

// The attributes written to each element, as strings, and its text, so that an element drawn again
// is compared with what was written to it rather than read back from the DOM.
const written = new WeakMap();

// What was written to an element, or what it has, if it wasn't written here.
function writtenOf(node) {
  let cached = written.get(node);
  if (!cached) {
    cached = {attributes: {}, text: undefined};
    for (const {name, value} of Array.from(node.attributes)) cached.attributes[name] = value;
    written.set(node, cached);
  }
  return cached;
}

// Creates an SVG element with the defined attributes, skipping null and undefined values.
export function create(name, attributes = {}) {
  const node = document.createElementNS(namespace, name);
  const cached = {};
  for (const key in attributes) {
    const value = attributes[key];
    if (value != null) node.setAttribute(key, (cached[key] = `${value}`));
  }
  written.set(node, {attributes: cached, text: undefined});
  return node;
}

// Sets an attribute of an element, or removes it with null, if it changed.
export function setAttribute(node, key, value) {
  const {attributes} = writtenOf(node);
  if (value == null) {
    if (key in attributes) (node.removeAttribute(key), delete attributes[key]);
  } else if (attributes[key] !== `${value}`) node.setAttribute(key, (attributes[key] = `${value}`));
}

// The value of an attribute of an element, as written.
export function getAttribute(node, key) {
  return writtenOf(node).attributes[key] ?? null;
}

// Sets the text of an element, if it changed.
export function setText(node, text) {
  const cached = writtenOf(node);
  if (cached.text === undefined) cached.text = node.textContent;
  if (cached.text !== text) node.textContent = cached.text = text;
}

// Appends an element to the current group of the renderer. Between erase and render, such as in the
// frames of a transition, the element drawn at the same place last time is reused instead, if it
// has the same name, so that only its attributes change.
export function append(renderer, name, attributes) {
  const group = renderer._group;
  const cursors = renderer._cursors;
  // The shape being drawn in this group, if any, which keeps the elements it draws there.
  const shape = renderer._shape?.group === group ? renderer._shape : null;
  if (!cursors) {
    const node = create(name, attributes);
    group.append(node);
    shape?.elements.push(node);
    return node;
  }
  // The cursor of a group is the element to reuse next, and how many have been drawn.
  let cursor = cursors.get(group);
  if (!cursor) {
    cursor = {next: group.firstChild, n: 0};
    cursors.set(group, cursor);
  }
  // A shape reuses the elements it drew in the last frame, in order, moved here if they're elsewhere,
  // such as after the shapes before it drew fewer, or in the group of another row; otherwise, the
  // element here is reused.
  const used = renderer._used;
  let node = shape ? shape.before[shape.k++] : cursor.next;
  const reusable = node && node.localName === name && (shape || node.parentNode === group) && !used.has(node);
  if (reusable) {
    update(node, attributes);
    // A group's transform is written as the group is transformed, in each frame.
    if (name === "g") renderer._groups.add(node);
    if (node !== cursor.next) {
      // An element moved from another group is skipped by that group's cursor.
      const from = cursors.get(node.parentNode);
      if (from && from !== cursor && from.next === node) from.next = node.nextSibling;
      group.insertBefore(node, cursor.next);
    }
  } else {
    node = create(name, attributes);
    group.insertBefore(node, cursor.next);
  }
  // A group starts at its first child, so that render removes what isn't drawn in it again, even if
  // nothing is, such as a clip whose shapes draw nothing.
  if (name === "g" && !cursors.has(node)) cursors.set(node, {next: node.firstChild, n: 0});
  used.add(node);
  shape?.elements.push(node);
  cursor.next = node.nextSibling;
  cursor.n++;
  return node;
}

// Sets the defined attributes of an element that changed, and removes the others.
// Writes the attributes of an element drawn again that changed, and removes those it no longer has,
// comparing with what was written to it; the transform of a group is written by transform.
function update(node, attributes) {
  const cached = writtenOf(node).attributes;
  for (const key in cached) {
    if (attributes[key] == null && !(key === "transform" && node.localName === "g")) {
      node.removeAttribute(key);
      delete cached[key];
    }
  }
  for (const key in attributes) {
    const value = attributes[key];
    if (value != null && cached[key] !== `${value}`) node.setAttribute(key, (cached[key] = `${value}`));
  }
}

// Whether something has been drawn in a group, in this frame if elements are reused.
export function drawn(renderer, group) {
  const cursors = renderer._cursors;
  return cursors ? (cursors.get(group)?.n ?? 0) > 0 : group.hasChildNodes();
}

export function degrees(radians) {
  return (radians * 180) / Math.PI;
}

// Like Canvas, an explicit opacity replaces the alpha of the color instead of multiplying it.
function opaque(value, opacity) {
  if (opacity == null || typeof value !== "string") return value;
  const c = color(value);
  return c && c.opacity !== 1 ? c.copy({opacity: 1}).formatRgb() : value;
}

export function paint({fill, fillOpacity, stroke, strokeOpacity, strokeWidth}) {
  return {
    fill: opaque(fill, fillOpacity),
    "fill-opacity": fillOpacity,
    stroke: opaque(stroke, strokeOpacity),
    "stroke-opacity": strokeOpacity,
    "stroke-width": strokeWidth,
  };
}
