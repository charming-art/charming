import {primitive} from "./define.js";

// A group translated to x and y, rotated by rotate, under which the shapes appended to it are drawn.
export const g = primitive(() => {}, {defined: ["x", "y"]});
