import {bind} from "../../core/transform/bind.js";
import {isColor} from "../color.js";
import {scaledKeys} from "./scales.js";
import {Selection} from "../selection.js";

const field = (name) => (d) => d[name];

const colorKeys = ["fill", "stroke"];

// A channel can be a descriptor that names the scale it uses, such as {value: "v2", scale: "y"}.
// The options of scales, such as their domains, are given to cm.plane and cm.polar by name, and
// the orders of categories to the transforms that need them, such as cm.spreadX's domain.
function isDescriptor(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) && "value" in value;
}

// A string is a field name, except for a fill or stroke color, which is a constant.
function maybeChannel(key, value) {
  if (typeof value !== "string") return value;
  if (colorKeys.includes(key) && isColor(value)) return value;
  return field(value);
}

// Options whose strings are literal, the style of a shape rather than its data, such as the
// alignment or the font of a text, the curve of a line or the position of a label, and options
// whose values are functions themselves, such as a format or an easing.
const literals = new Set([
  "anchor",
  "contrast",
  "curve",
  "d",
  "ease",
  "fontFamily",
  "fontStyle",
  "fontWeight",
  "format",
  "paintOrder",
  "position",
  "strokeCap",
  "strokeJoin",
  "textAlign",
  "textBaseline",
  "transformOrigin",
]);

// The stages of transitions, whose states are options of their own, such as enter: {fill: "red"}.
const stages = new Set(["appear", "enter", "exit"]);

// The options whose strings may be colors, which stay constants: fill, stroke and the halo of a
// label.
const paintKeys = [...colorKeys, "halo"];

// Whether a string option names a field of the data, like a channel of cm.encode: an option of a
// channel, such as text or x, rather than of style, and other than a color for a paint, such as
// fill, stroke or halo.
export function isField(key, value) {
  if (typeof value !== "string" || literals.has(key)) return false;
  return !(paintKeys.includes(key) && isColor(value));
}

// Options with the strings of their channels as accessors of fields, like cm.encode, by field,
// unless they name a bound channel, one of the given names, which the shape reads, such as {y:
// "v2"}; also in the states of transitions, such as enter: {text: "name"}. The shapes added to an
// encoded flow read the fields of the datum of each row, and those of cm.annotate the fields of its
// own data.
export function fieldOptions(options, channels = new Set(), field = (name) => (d) => d.datum?.[name]) {
  const resolve = (key, value) => {
    // A selection given as a filter draws the rows it chooses.
    if (key === "filter" && value instanceof Selection) return (d) => value.test(d);
    return isField(key, value) && !channels.has(value) ? field(value) : value;
  };
  const resolved = {};
  for (const [key, value] of Object.entries(options)) {
    const state = stages.has(key) && value !== null && typeof value === "object" && !Array.isArray(value);
    resolved[key] = state
      ? Object.fromEntries(Object.entries(value).map(([name, v]) => [name, resolve(name, v)]))
      : resolve(key, value);
  }
  return resolved;
}

// The bound channels of a context, which its shapes read by name: the channels encoded and those of
// later transforms, such as y1 of a stack, but not those that cm.plane and cm.polar add to draw,
// such as the series copied from fill to z, or the middle of a position that isn't encoded.
function channelsOf({value = {}, derived = []}) {
  return new Set(Object.keys(value).filter((key) => !derived.includes(key)));
}

// The options of the shapes added to an encoded flow, with the strings of their channels as
// fields of the datum, and selections as tests of the rows, such as a filter.
export function resolveFields(options, context) {
  return fieldOptions(options, channelsOf(context));
}

export function encode(flow, data, options = {}) {
  const channels = {};
  const hints = {};
  for (const key in options) {
    const option = options[key];
    const {value, scale} = isDescriptor(option) ? option : {value: option};
    const descriptor = scale === undefined ? {} : {scale};
    const channel = (channels[key] = maybeChannel(key, value));
    // The scale of a channel is resolved later, by cm.plane. A field names the channel, which
    // labels its axis. A color, radius or opacity is scaled only if it varies with the data, so a
    // constant such as "red" or 3 stays as it is.
    const label = typeof value === "string" && typeof channel === "function" ? {label: value} : null;
    if (isDescriptor(option)) hints[key] = {...label, ...descriptor};
    else if (label) hints[key] = label;
    else if (scaledKeys.includes(key) && (typeof channel === "function" || Array.isArray(channel))) hints[key] = {};
  }
  // The hints of the channels encoded again are replaced, and the others are kept. The shapes added
  // to an encoded flow read the strings of their channels as fields, like cm.encode. So are the
  // accessors of the channels, by which interactions choose rows by the value of a channel in the
  // data, such as every row at the date hovered.
  const accessors = Object.fromEntries(Object.entries(channels).filter(([, channel]) => typeof channel === "function"));
  return bind(flow, data, channels).map((context) => {
    const kept = Object.entries(context.hints ?? {}).filter(([key]) => !(key in options));
    const keptAccessors = Object.entries(context.accessors ?? {}).filter(([key]) => !(key in options));
    return {
      ...context,
      hints: {...Object.fromEntries(kept), ...hints},
      resolve: resolveFields,
      accessors: {...Object.fromEntries(keptAccessors), ...accessors},
    };
  });
}
