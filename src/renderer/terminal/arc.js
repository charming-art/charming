import {arcPath} from "../../core/arc.js";

export function terminal$arc(options) {
  return this.path(arcPath(options));
}
