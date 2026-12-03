// The nodes of several charts, one under another.
export function charts(...nodes) {
  const div = document.createElement("div");
  div.style.display = "flex";
  div.style.flexDirection = "column";
  div.style.gap = "8px";
  div.append(...nodes);
  return div;
}
