// The values of the rows I, in order, for the instanced draws, which read the first I.length values
// of each channel rather than the rows I, such as when rows with a missing position aren't drawn. A
// GLSL attribute, a function, is kept as it is; the data, read by GLSL attributes, is gathered too.
export function gather(I, value, data) {
  if (I.every((i, k) => i === k)) return [I, value, data];
  const gathered = {};
  for (const key in value) gathered[key] = Array.isArray(value[key]) ? I.map((i) => value[key][i]) : value[key];
  return [Array.from(I, (_, k) => k), gathered, data && Array.from(I, (i) => data[i])];
}
