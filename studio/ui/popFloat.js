// Which element each floating pop-up (Pop.jsx PopFloat) belongs to: it is put on the page itself, so a
// host's "pressed outside" and "focus left" checks ask `within` instead of only `contains`.
const owners = new WeakMap()
export function ownPopLayer(layer, owner) { owners.set(layer, owner) }

// Whether `target` is in `root`, or in a (possibly nested) pop-up that floats out of it.
export function within(root, target) {
  if (!root || !(target instanceof Node)) return false
  let node = target
  while (node) {
    if (root.contains(node)) return true
    const layer = (node instanceof Element ? node : node.parentElement)?.closest('[data-pop-float]')
    const owner = layer && owners.get(layer)
    if (!owner || owner === node) return false
    node = owner
  }
  return false
}
