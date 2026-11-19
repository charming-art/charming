// Calls callback with the flow and params, and returns what it returns, such as the flow it built,
// so that a function building part of a flow can be chained, unlike flow.call, which returns the
// flow it's called on.
export function flow$pipe(callback, ...params) {
  return callback(this, ...params);
}
