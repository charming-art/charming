import {primitive} from "./define.js";

export const clear = primitive((renderer, I, value) => {
  const {fill: F = []} = value;
  for (const i of I) renderer.clear({fill: F[i]});
});
