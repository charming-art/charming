// Sets the renderer that draws the flow, such as cm.svg(), as made by calling it.
export function flow$renderer(renderer) {
  if (arguments.length === 0) return this._context.renderer;
  if (renderer != null && typeof renderer.node !== "function") throw new Error(`invalid renderer: ${renderer}`);
  this._context.renderer = renderer;
  return this;
}
