// The groups whose rows are the indices of the rows of another group, such as the group of the flow
// a composite shape draws into, whose array options, such as r: value.r, are read at those indices.
// A group is one because it's made so, so that the mark follows the groups a flow ends up with: the
// rows that a transform makes anew, such as the groups of cm.groupX, aren't indices.
const indexGroups = new WeakSet();

export function indexGroup(group) {
  indexGroups.add(group);
  return group;
}

export function isIndexGroup(group) {
  return indexGroups.has(group);
}

// A row of a group as a group of its own, as a flow nests its rows to draw a shape under each; the
// rows of an index group stay indices.
export function nestRow(d, i, group) {
  const row = [d];
  return group && indexGroups.has(group) ? indexGroup(row) : row;
}
