// Clears what's drawn, such as for each frame of a transition, keeping the background.
export function terminal$erase() {
  const {pixelWidth, pixelHeight, background} = this._props;
  // Shapes drawn before are queued in the backend: discard them.
  this._backend.clear();
  this._buffer.fill(null);
  this._context.fillStyle = background;
  this._context.fillRect(0, 0, pixelWidth, pixelHeight);
  return this;
}
