// Pan is measured in fractions of the visible map, excluding its frame.
export function moveMap(view, x, y, zoom = view.zoom) {
  if (zoom === 1) return { zoom, x: 0, y: 0 };
  const limit = (zoom - 1) / 2;
  const clamp = n => Math.max(-limit, Math.min(limit, n));
  return { zoom, x: clamp(x), y: clamp(y) };
}

export function zoomMap(view, factor, x = 0, y = 0) {
  const zoom = Math.max(1, Math.min(16, view.zoom * factor));
  const ratio = zoom / view.zoom;
  return moveMap(view, x + (view.x - x) * ratio, y + (view.y - y) * ratio, zoom);
}

export function mapPoint(view, x, y, limit) {
  if (Math.max(Math.abs(x), Math.abs(y)) > .5) return null;
  const factor = 2 * limit / view.zoom;
  return { x: (x - view.x) * factor, z: (y - view.y) * factor };
}
