import {InternMap, InternSet, max, min} from "d3-array";

// Missing values, null or undefined, map to NaN, like Plot, rather than to the position of 0.
function linear([d, d1], [r, r1] = [0, 1], clamp = false) {
  const k = d1 - d;
  return (x) => {
    if (x == null) return NaN;
    let t = k === 0 ? 0.5 : (x - d) / k;
    if (clamp) t = Math.max(0, Math.min(1, t));
    return r * (1 - t) + t * r1;
  };
}

// InternMap and InternSet treat equal dates as one value.
function ordinal(domain, range) {
  const index = new InternMap(domain.map((d, i) => [d, i]));
  return (x) => range[index.get(x) % range.length];
}

export function point(domain, range) {
  const index = new InternMap(domain.map((d, i) => [d, i]));
  const map = linear([0, domain.length - 1], range);
  return (x) => map(index.get(x));
}

export function discrete(scale, V) {
  if (scale === "ordinal") return true;
  if (scale === "linear") return false;
  if (scale) return typeof scale.ticks !== "function";
  const v = V.find((v) => v != null);
  return typeof v !== "number" && !(v instanceof Date);
}

export function domainOf(scale, V) {
  return discrete(scale, V) ? Array.from(new InternSet(V)) : [min(V), max(V)];
}

// With clamp, values past the domain of a continuous scale map to the ends of its range. A scale is
// named "linear" or "ordinal", compared ignoring case, else it's unknown, or is a d3 scale.
function scaleOf({scale, domain, range, clamp}, V, ordinalOf) {
  if (typeof scale === "string") {
    const type = scale.toLowerCase();
    if (type !== "linear" && type !== "ordinal") throw new Error(`unknown scale type: ${scale}`);
    scale = type;
  }
  const o = discrete(scale, V);
  if (domain === undefined) domain = domainOf(scale, V);
  if (typeof scale === "function") {
    const s = scale.copy().domain(domain);
    if (clamp && s.clamp) s.clamp(true);
    return range === undefined ? s : s.range(range);
  }
  return o ? ordinalOf(domain, range) : linear(domain, range, clamp);
}

function applyScale(value, options, ordinalOf) {
  return Object.fromEntries(
    Object.entries(value).map(([key, V]) => {
      const {[key]: descriptor} = options;
      if (!descriptor) return [key, V];
      // A plain array, so that a typed array can be mapped to values such as colors.
      return [key, Array.from(V, scaleOf(descriptor, V, ordinalOf))];
    }),
  );
}

export function scale(_, data, options, ordinalOf = ordinal) {
  if (!data) throw new Error("No channels: call flow.transform(cm.bind, channels) before cm.scale.");
  const m = data.length;
  const newData = new Array(m);
  for (let j = 0; j < m; j++) {
    const context = data[j];
    newData[j] = {...context, value: applyScale(context.value, options, ordinalOf)};
  }
  return newData;
}
