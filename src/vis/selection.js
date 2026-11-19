import {InternSet} from "d3-array";
import {signal} from "../core/signal.js";

// A selection: the rows chosen by the sources that select them, such as the point under the pointer
// of cm.nearestX, as a clause per source, kept in a signal, so that what reads it, such as a filter
// or a channel by match, is drawn again when it changes. A clause chooses rows by their key, else by
// their datum, such as the row hovered, or by the value of a channel, given by an accessor of the
// datum, such as every row at the date hovered, across series. The clauses combine by resolve:
// single, the latest only, union or intersect.
export function selection({resolve = "single"} = {}) {
  return new Selection(resolve);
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
  // Whether the selection chooses a row, such as a row a shape draws, with its datum and its key; an
  // empty selection chooses none.
  test: {
    value(row) {
      const clauses = Array.from(this._clauses.value.values());
      if (!clauses.length) return false;
      if (this._resolve === "single") return chooses(clauses[clauses.length - 1], row);
      if (this._resolve === "intersect") return clauses.every((clause) => chooses(clause, row));
      return clauses.some((clause) => chooses(clause, row));
    },
  },
  // A channel by selection: selected for the rows chosen, else other, and empty for every row when the
  // selection is empty, the same as selected by default, such as an opacity that dims the rows not
  // hovered, and none while nothing is.
  match: {
    value(selected, other, empty = selected) {
      return (row) => {
        if (!this._clauses.value.size) return empty;
        return this.test(row) ? selected : other;
      };
    },
  },
});

// Values compare by their primitive value, such as dates by their time.
function normalize({keys, datums, value, values} = {}) {
  return {
    ...(keys && {keys: new InternSet(keys)}),
    ...(datums && {datums: new Set(datums)}),
    ...(value && {value, values: new InternSet(values)}),
  };
}

function chooses({keys, datums, value, values}, row) {
  if (value) return values.has(value(row.datum));
  if (keys && row.key !== undefined) return keys.has(row.key);
  return datums ? datums.has(row.datum) : false;
}
