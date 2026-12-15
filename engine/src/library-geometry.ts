export function swatchLayout(width: number, minimum = 56) {
  const columns = Math.max(1, Math.floor(width / minimum));
  return { columns, pitch: Math.max(1, Math.ceil(width / columns)) };
}

export function gridHeight(count: number, columns: number, pitch: number, available: number) {
  if (!count) return 0;
  const rows = Math.min(8, Math.ceil(count / columns), Math.max(1, Math.floor(available * 0.46 / pitch)));
  return rows * pitch;
}

export function visibleItems(count: number, columns: number, pitch: number, top: number, height: number) {
  if (!height) return { start: 0, end: 0 };
  const start = Math.max(0, Math.floor(top / pitch) - 1) * columns;
  const end = (Math.ceil((top + height) / pitch) + 1) * columns;
  return { start: Math.min(count, start), end: Math.min(count, end) };
}

export function anchoredScroll(index: number, columns: number, pitch: number) {
  return Math.floor(index / columns) * pitch;
}

export function scrollToItem(index: number, columns: number, pitch: number, top: number, height: number) {
  const rowTop = Math.floor(index / columns) * pitch;
  return Math.max(rowTop + pitch - height, Math.min(rowTop, top));
}

export function adjacentItem(key: string, index: number, columns: number, count: number) {
  switch (key) {
    case "Home": return 0;
    case "End": return count - 1;
    case "ArrowRight": return Math.min(count - 1, index + 1);
    case "ArrowLeft": return Math.max(0, index - 1);
    case "ArrowDown": return Math.min(count - 1, index + columns);
    case "ArrowUp": return Math.max(0, index - columns);
  }
}
