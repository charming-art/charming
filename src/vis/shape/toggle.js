import {mark} from "../../core/shape/define.js";
import {register} from "../interaction/registry.js";
import {originOf} from "../transform/scales.js";
import {clauseOf, nearestOf, regionOf, same} from "./nearest.js";
import {selectionOf} from "../selection.js";

// The clause of the rows picked: those of their keys, else of their datums, or with shared, those
// of the values of the channel, such as the series clicked.
function clauseOfPicks(picks) {
  if (!picks.length) return null;
  const [{clause}] = picks;
  if (clause.value) return {value: clause.value, values: picks.flatMap(({clause}) => clause.values)};
  if (clause.keys) return {keys: picks.flatMap(({clause}) => clause.keys)};
  return {datums: picks.flatMap(({clause}) => clause.datums)};
}

// An interactor that selects the rows clicked, in a selection given as as, as the clause of source,
// the interactor by default, or a name given, such as for test's except: a click on a row, within
// maxDistance pixels of it, selects it alone, or with shift, adds it to the rows selected, or
// removes it if it's one of them; a click on the row selected alone, or on nothing, or a double-click
// anywhere, clears them. With shared, it selects every row that shares the value of a channel with
// the row clicked, such as shared: "fill" for a series. Like
// cm.nearest, it picks the rows by their boxes, or in cm.polar, their wedges, and in facets, those
// of the cell clicked.
export const toggle = mark((flow, value, {frame, group, index, accessors, options = {}} = {}) => {
  const {maxDistance = 4, source = flow._parent} = options;
  const selection = selectionOf(options.as);
  if (!selection) return;
  // Shared true shares x, as cm.tip's does.
  const shared = options.shared === true ? "x" : options.shared;
  const node = flow._parent;
  const renderer = flow.renderer();
  const [ox, oy] = originOf(node, index);
  const {width, height} = renderer._props;
  const region = regionOf(flow, value, frame, [ox, oy], {width, height}, {group, value, accessors});
  const entry = register(renderer, node, index, region, flow._context);
  entry.picks ??= [];
  const set = (picks) => {
    entry.picks = picks;
    selection.set(source, clauseOfPicks(picks));
  };
  // The rows picked, as the selection used them when the click was pressed: none while another
  // source's clause was the one used, such as a brush's on the same selection, which a click then
  // replaces, even if the release clears that brush first.
  entry.down = () => {
    entry.used = selection._uses(source);
  };
  const current = () => ((entry.used ?? selection._uses(source)) ? entry.picks : []);
  entry.click = (point, {shift}) => {
    const picked = nearestOf(point, entry.regions, [1, 1], maxDistance);
    if (!picked) return false;
    const [clause, id] = clauseOf(picked, shared);
    const picks = current();
    const has = picks.some((pick) => same(pick.id, id));
    if (shift) set(has ? picks.filter((pick) => !same(pick.id, id)) : [...picks, {clause, id}]);
    else set(has && picks.length === 1 ? [] : [{clause, id}]);
    return true;
  };
  // A click on nothing, that no other interactor took, such as a legend's item, clears.
  entry.miss = (point, {shift}) => {
    if (!shift && current().length) set([]);
  };
  entry.dblclick = () => {
    if (selection._uses(source) && entry.picks.length) set([]);
  };
  entry.drop = () => selection.set(source, null);
});
