import {changed, track} from "./flow/step.js";

// A signal: a value that flows read, such as the size of a dataset or the row a pointer is over.
// Reading its value as a flow computes records the read; setting a new one makes what read it run
// again, and draws its flows again, on the next frame.
export function signal(value) {
  return new Signal(value);
}

function Signal(value) {
  Object.defineProperties(this, {
    _value: {value, writable: true},
    _readers: {value: new Set()},
  });
}

Object.defineProperty(Signal.prototype, "value", {
  get() {
    track(this);
    return this._value;
  },
  set(value) {
    if (Object.is(value, this._value)) return;
    this._value = value;
    changed(this);
  },
});
