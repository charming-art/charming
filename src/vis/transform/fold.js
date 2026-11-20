import {bind} from "../../core/transform/bind.js";
import {resolveFields} from "./encode.js";
import {indexOf} from "./reduce.js";

// Folds the fields of each row into rows of their own, like Vega-Lite's fold: with {x: fields}, a
// row becomes one row per field, whose x is the name of the field and y its value in the row, such
// as the dimensions of parallel coordinates, or the spokes of a radar chart; with {y: fields}, y is
// the name and x the value. The rows of each field follow those of the one before. Each keeps its
// datum, the row it came from, so that it's chosen, colored and described as that row, and the
// channels encoded before, such as a stroke; z, unless encoded, is the row it came from, so that a
// line is drawn through the fields of each row. The names of the fields are the categories of their
// position, in order; the fields are kept as the context's folded, such as for a brush of each.
// Without channels encoded before, it folds the rows of the flow as they are, whose shapes then read
// their options as those of an encoded flow, such as a filter by selection.
export function fold(flow, data, options = {}) {
  if (options.x !== undefined && options.y !== undefined) throw new Error("invalid fold: x and y");
  if (options.x === undefined && options.y === undefined) throw new Error("missing fields: x or y");
  const key = options.y !== undefined && options.x === undefined ? "y" : "x";
  const other = key === "x" ? "y" : "x";
  // A field given alone, as a string, is folded as one, not as its characters; the fields are a
  // list of them, such as an array.
  const given = options[key];
  if (typeof given !== "string" && (given == null || typeof given[Symbol.iterator] !== "function"))
    throw new Error(`invalid fold: ${given}`);
  const fields = typeof given === "string" ? [given] : Array.from(given);
  return (data ?? bind(flow, null, {})).map((context) => {
    const {group, value = {}, hints = {}, accessors = {}} = context;
    const I = indexOf(context);
    const rows = fields.flatMap(() => I);
    const at = (f) => fields.flatMap((field) => I.map((i) => f(i, field)));
    const folded = {};
    for (const channel in value) {
      if (channel === key || channel === other) continue;
      const V = value[channel];
      folded[channel] = Array.isArray(V) ? at((i) => V[i]) : V;
    }
    folded[key] = at((i, field) => field);
    folded[other] = at((i, field) => group[i]?.[field]);
    if (!("z" in value)) folded.z = at((i) => i);
    const kept = Object.fromEntries(Object.entries(hints).filter(([channel]) => channel !== key && channel !== other));
    const keptAccessors = Object.fromEntries(
      Object.entries(accessors).filter(([channel]) => channel !== key && channel !== other),
    );
    return {
      ...context,
      I: rows.map((_, i) => i),
      group: rows.map((i) => group[i]),
      value: folded,
      hints: {...kept, [key]: {domain: fields}, [other]: {}},
      accessors: keptAccessors,
      folded: {key, fields},
      resolve: context.resolve ?? resolveFields,
    };
  });
}
