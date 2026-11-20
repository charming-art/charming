import {InternSet} from "d3-array";
import {signal} from "../core/signal.js";
import {keyword} from "../core/keyword.js";

// A selection: the rows chosen by the sources that select them, such as the point under the pointer
// of cm.nearestX, as a clause per source, kept in a signal, so that what reads it, such as a filter
// or a channel by match, is drawn again when it changes. A clause chooses rows by their key, else by
// their datum, such as the row hovered, or by the value of a channel, given by an accessor of the
// datum, such as every row at the date hovered, across series, or by ranges of channels, the values
// of an accessor of the datum mapped to pixels by a scale, such as the rows under a brush. The clauses
// combine by resolve: single, the latest only, union or intersect.
export function selection({resolve = "single"} = {}) {
  return new Selection(keyword(resolve, "resolve", ["single", "union", "intersect"]));
}

// The selection given to an interactor or a legend as as, which must be one, such as cm.selection(),
// else it would fail only on the first event, inside its handler; none is none.
export function selectionOf(as) {
  if (as != null && !(as instanceof Selection)) throw new Error(`invalid as: ${as}`);
  return as;
}

export function Selection(resolve) {
  Object.defineProperties(this, {
    _resolve: {value: resolve},
    _clauses: {value: signal(new Map())},
  });
}

Object.defineProperties(Selection.prototype, {
  // Sets the clause of a source, or removes it with null.
  set: {
    value(source, clause) {
      const clauses = new Map(this._clauses._value);
      if (clause == null) clauses.delete(source);
      else {
        clauses.delete(source);
        clauses.set(source, normalize(clause));
      }
      this._clauses.value = clauses;
      return this;
    },
  },
  // Whether the selection chooses a row, such as a row a shape draws, with its datum and its key;
  // the clause of the source except is ignored, such as the brush of the view filtered by the
  // others in a crossfilter. Without clauses, it's empty, false by default: none is chosen.
  test: {
    value(row, {except, empty = false} = {}) {
      const clauses = [];
      for (const [source, clause] of this._clauses.value) if (source !== except) clauses.push(clause);
      if (!clauses.length) return empty;
      if (this._resolve === "single") return chooses(clauses[clauses.length - 1], row);
      if (this._resolve === "intersect") return clauses.every((clause) => chooses(clause, row));
      return clauses.some((clause) => chooses(clause, row));
    },
  },
  // Whether the clause of a source is one that test uses: with single, if it's the latest, else if
  // it's set; such as for cm.toggle, whose rows are those shown only while its clause is used.
  _uses: {
    value(source) {
      const clauses = this._clauses.value;
      if (!clauses.has(source)) return false;
      return this._resolve !== "single" || Array.from(clauses.keys()).at(-1) === source;
    },
  },
  // A channel by selection: selected for the rows chosen, else other, and empty for every row when the
  // selection is empty, the same as selected by default, such as an opacity that dims the rows not
  // hovered, and none while nothing is. Each may be a function of the row, such as (d) => d.fill to
  // keep the color of the rows chosen.
  match: {
    value(selected, other, empty = selected) {
      const at = (v, row) => (typeof v === "function" ? v(row) : v);
      return (row) => {
        if (!this._clauses.value.size) return at(empty, row);
        return at(this.test(row) ? selected : other, row);
      };
    },
  },
});

// Values compare by their primitive value, such as dates by their time.
function normalize({keys, datums, value, values, ranges} = {}) {
  return {
    ...(ranges && {ranges}),
    ...(keys && {keys: new InternSet(keys)}),
    ...(datums && {datums: new Set(datums)}),
    ...(value && {value, values: new InternSet(values)}),
  };
}

// A range chooses the rows whose value, mapped to pixels, is in it, such as from a brush, or whose
// band overlaps it, half of which is given by half, if any.
function chooses({keys, datums, value, values, ranges}, row) {
  if (ranges) {
    return ranges.every(({value, map, half, range: [lo, hi]}) => {
      const v = value(row.datum);
      const p = map(v);
      const h = half ? half(v) : 0;
      return p + h >= lo && p - h <= hi;
    });
  }
  if (value) return values.has(value(row.datum));
  if (keys && row.key !== undefined) return keys.has(row.key);
  return datums ? datums.has(row.datum) : false;
}
