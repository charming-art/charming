import assert from "node:assert";
import {afterEach, beforeEach, test, vi} from "vitest";
import "../install-canvas-mock.js";
import * as cm from "../../src/index.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const a = {name: "a", date: new Date(Date.UTC(2020, 0, 1))};
const b = {name: "b", date: new Date(Date.UTC(2020, 0, 2))};
const c = {name: "c", date: new Date(Date.UTC(2020, 0, 1))};

test("cm.selection() chooses no rows while it's empty", () => {
  const selection = cm.selection();
  assert.strictEqual(selection.test({datum: a}), false);
});

test("selection.set(source, clause) chooses rows by their datum, and set(source, null) removes the clause", () => {
  const selection = cm.selection();
  selection.set("hover", {datums: [a]});
  assert.strictEqual(selection.test({datum: a}), true);
  assert.strictEqual(selection.test({datum: b}), false);
  selection.set("hover", null);
  assert.strictEqual(selection.test({datum: a}), false);
});

test("selection.set(source, clause) chooses rows by their key, if they have one", () => {
  const selection = cm.selection().set("hover", {keys: ["a"]});
  assert.strictEqual(selection.test({key: "a", datum: b}), true);
  assert.strictEqual(selection.test({key: "b", datum: a}), false);
});

test("selection.set(source, clause) chooses rows by the value of an accessor of their datum, such as dates by their time", () => {
  const selection = cm.selection().set("hover", {value: (d) => d.date, values: [new Date(Date.UTC(2020, 0, 1))]});
  assert.deepStrictEqual(
    [a, b, c].map((datum) => selection.test({datum})),
    [true, false, true],
  );
});

test("selection.set(source, clause) replaces the clause of the source", () => {
  const selection = cm
    .selection()
    .set("hover", {datums: [a]})
    .set("hover", {datums: [b]});
  assert.deepStrictEqual(
    [a, b].map((datum) => selection.test({datum})),
    [false, true],
  );
});

test("cm.selection() resolves the clauses of its sources: the latest, the union or the intersection", () => {
  const set = (resolve) =>
    cm
      .selection({resolve})
      .set("one", {datums: [a, b]})
      .set("two", {datums: [b, c]});
  const chosen = (selection) => [a, b, c].map((datum) => selection.test({datum}));
  assert.deepStrictEqual(chosen(set("single")), [false, true, true]);
  assert.deepStrictEqual(chosen(set("union")), [true, true, true]);
  assert.deepStrictEqual(chosen(set("intersect")), [false, true, false]);
});

test("selection.match(selected, other, empty) gives selected or other by whether a row is chosen, and empty while none is", () => {
  const selection = cm.selection();
  const opacity = selection.match(1, 0.2, 0.5);
  assert.strictEqual(opacity({datum: a}), 0.5);
  assert.strictEqual(selection.match(1, 0.2)({datum: a}), 1);
  selection.set("hover", {datums: [a]});
  assert.strictEqual(opacity({datum: a}), 1);
  assert.strictEqual(opacity({datum: b}), 0.2);
});

test("a selection as the filter of a shape of an encoded flow draws the rows it chooses, again as it changes", () => {
  const selection = cm.selection();
  const rows = [];
  const shape = Object.assign((renderer, I) => rows.push(I), {builtin: true});
  const root = cm.flow().renderer(cm.svg({width: 100, height: 100}));
  root
    .data([a, b, c])
    .transform(cm.encode, {x: "name"})
    .add(shape, {filter: selection, fill: selection.match("red", "gray")});
  root.render();
  selection.set("hover", {datums: [b]});
  vi.runAllTimers();
  assert.deepStrictEqual(rows, [[], [1]]);
});
