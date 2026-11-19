// The interactors drawn by each renderer, such as cm.nearestX, which listen to the pointer over the
// node of the renderer, an SVG or a canvas, once for all of them.
const registries = new WeakMap();

// The interactor of a node of the tree, drawn again as the flow is: its regions are those of its
// groups, such as the cells of facets, recorded anew as the node is expanded, from the first. The
// entry of a node is kept as it's drawn again, with what it last selected.
export function register(renderer, node, index, region) {
  let registry = registries.get(renderer);
  if (!registry) registries.set(renderer, (registry = listen(renderer)));
  let entry = registry.get(node);
  if (!entry) {
    registry.set(node, (entry = {regions: []}));
    prune(registry);
  }
  if (index === 0) entry.regions = [];
  entry.regions.push(region);
  return entry;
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

function listen(renderer) {
  const registry = new Map();
  const node = renderer.node();
  const each = (callback) => {
    drop(registry);
    for (const entry of Array.from(registry.values())) callback(entry);
  };
  node.addEventListener("pointermove", (event) => {
    const point = pointerOf(renderer, event);
    pointers.set(registry, point);
    each((entry) => entry.move(point));
  });
  node.addEventListener("pointerleave", () => {
    pointers.delete(registry);
    each((entry) => entry.leave());
  });
  return registry;
}

// Drops the interactors no longer in the tree, such as those of a chart built anew, and what they
// selected with them.
function drop(registry) {
  for (const [key, entry] of Array.from(registry)) {
    if (attached(key)) continue;
    registry.delete(key);
    entry.leave?.();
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
