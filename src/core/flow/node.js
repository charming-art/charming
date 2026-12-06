// The node of the renderer of the flow, such as the svg element of cm.svg(), to put on the page, or
// null without a renderer.
export function flow$node() {
  return this._context.renderer?.node() ?? null;
}
