// The interactors drawn by each renderer, such as cm.nearestX, which listen to the pointer over the
// node of the renderer, an SVG or a canvas, once for all of them.
const registries = new WeakMap();

// The flows whose draws prune each registry, as the interactors they no longer draw are dropped.
const subscribed = new WeakMap();

// The interactor of a node of the tree, drawn again as the flow is: its regions are those of its
// groups, such as the cells of facets, recorded anew as the node is expanded, from the first. The
// entry of a node is kept as it's drawn again, with what it last selected. Once the flow is drawn,
// the interactors it no longer draws are dropped, such as when it's built anew without them.
export function register(renderer, node, index, region, context) {
  let registry = registries.get(renderer);
  if (!registry) registries.set(renderer, (registry = listen(renderer)));
  let contexts = subscribed.get(registry);
  if (!contexts) subscribed.set(registry, (contexts = new WeakSet()));
  if (context && !contexts.has(context)) {
    contexts.add(context);
    context.drawn.add(() => prune(registry));
  }
  let entry = registry.get(node);
  if (!entry) {
    registry.set(node, (entry = {regions: []}));
    prune(registry);
  }
  if (index === 0) entry.regions = [];
  entry.regions.push(region);
  return entry;
}

// Drops the interactor of a node that no longer interacts, such as a legend drawn without a
// selection, and what it selected.
export function unregister(renderer, node) {
  const registry = registries.get(renderer);
  const entry = registry?.get(node);
  if (!entry) return;
  registry.delete(node);
  entry.drop?.();
}

// The pointer in the coordinates of the renderer, whose node may be drawn at another size, such as
// a canvas scaled by CSS.
function pointerOf(renderer, event) {
  const node = renderer.node();
  const {left, top, width, height} = node.getBoundingClientRect();
  const {width: w = width, height: h = height} = renderer._props ?? {};
  const kx = width ? w / width : 1;
  const ky = height ? h / height : 1;
  return [(event.clientX - left) * kx, (event.clientY - top) * ky];
}

// The pointer over the node of each renderer, while it's over it.
const pointers = new WeakMap();

// The pointer is pressed, moved, released and leaves; a press handled by an interactor, such as a
// brush starting, captures the pointer, so that a drag goes on outside the node.
function listen(renderer) {
  const registry = new Map();
  const node = (registry.node = renderer.node());
  const each = (callback) => {
    drop(registry);
    let handled = false;
    for (const entry of Array.from(registry.values())) if (callback(entry)) handled = true;
    return handled;
  };
  // A drag ends where the pointer is released. If the pointer isn't captured, such as one a browser
  // refuses to, it may be released outside the node, so the window listens for that pointer too.
  let release = null;
  // A click is a press of the primary button released where it started, give or take a few pixels,
  // unless it dragged, such as a brush; shift adds to what's selected rather than replace it.
  let press = null;
  const up = (event) => {
    if (release && event.pointerId !== release.id) return;
    release?.remove();
    const point = pointerOf(renderer, event);
    // An interactor whose gesture was a drag, such as a brush moved, says so, and it isn't a click.
    const dragged = each((entry) => entry.up?.(point));
    const pressed = press;
    press = null;
    if (dragged || event.type !== "pointerup" || !pressed || event.button > 0) return;
    if (Math.hypot(point[0] - pressed[0], point[1] - pressed[1]) > 3) return;
    // A click is offered to every interactor; those it missed hear of it only if none took it, such
    // as cm.toggle clearing on a click on nothing, but not on a click on a legend's item.
    const shift = event.shiftKey;
    if (!each((entry) => entry.click?.(point, {shift}))) each((entry) => entry.miss?.(point, {shift}));
  };
  node.addEventListener("pointerdown", (event) => {
    const point = pointerOf(renderer, event);
    // Only the primary button presses, for clicks.
    press = event.button > 0 ? null : point;
    if (!each((entry) => entry.down?.(point))) return;
    event.preventDefault();
    try {
      node.setPointerCapture?.(event.pointerId);
    } catch {
      // A pointer that isn't active, such as one of a synthetic event, can't be captured.
    }
    if (node.hasPointerCapture?.(event.pointerId) || typeof window === "undefined") return;
    release?.remove();
    const id = event.pointerId;
    const remove = () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      release = null;
    };
    release = {id, remove};
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
  node.addEventListener("pointermove", (event) => {
    const point = pointerOf(renderer, event);
    pointers.set(registry, point);
    each((entry) => entry.move?.(point));
  });
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", up);
  // A double-click clears what clicks selected, such as with a legend or cm.toggle, like Vega-Lite's;
  // it doesn't select the text of the page, as the press of its second click would.
  node.addEventListener("mousedown", (event) => {
    if (event.detail > 1) event.preventDefault();
  });
  node.addEventListener("dblclick", (event) => {
    event.preventDefault();
    const point = pointerOf(renderer, event);
    each((entry) => entry.dblclick?.(point));
  });
  node.addEventListener("pointerleave", () => {
    pointers.delete(registry);
    // A press is forgotten once the pointer leaves, as it may be released unseen; a pointer
    // captured, such as by a brush, doesn't leave until it's released.
    press = null;
    each((entry) => entry.leave?.());
  });
  return registry;
}

// Drops the interactors no longer in the tree, such as those of a chart built anew, and what they
// selected with them.
function drop(registry) {
  let dropped = false;
  for (const [key, entry] of Array.from(registry)) {
    if (attached(key)) continue;
    registry.delete(key);
    entry.drop?.();
    dropped = true;
  }
  // Touches pan the page again over a renderer without interactors that drag, such as brushes.
  if (dropped && !Array.from(registry.values()).some((entry) => entry.touch)) {
    const style = registry.node?.style;
    if (style?.touchAction === "none") style.touchAction = "";
  }
}

// When a new interactor is drawn, the ones it replaced are dropped once the flow is drawn, rather
// than when the pointer moves next, so that a flow built anew for each frame, such as an animation,
// doesn't keep every frame: as it's drawn, the shapes a composite makes aren't in the tree yet. The
// interactors left see the pointer where it is, if it's over the node, so that those of a chart
// built anew under it select what's under it at once, rather than when it moves.
const pruning = new WeakSet();

function prune(registry) {
  if (pruning.has(registry)) return;
  pruning.add(registry);
  queueMicrotask(() => {
    pruning.delete(registry);
    drop(registry);
    const point = pointers.get(registry);
    if (point) for (const entry of Array.from(registry.values())) entry.move?.(point);
  });
}

// Whether a node is still in its tree: each node up to the root is a child of its parent, or one
// of the shapes a composite made.
function attached(node) {
  for (let child = node, parent = node._parent; parent; child = parent, parent = parent._parent) {
    if (!parent._children.includes(child) && !parent._made?.some((made) => made.includes(child))) return false;
  }
  return true;
}
