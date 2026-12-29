const TILE = 256;

export type Tile = { uri: string; left: number; top: number };

/**
 * The pictures of the map around a place, which is in the middle of the view. Only those that are
 * seen, because OpenStreetMap doesn't allow loading more.
 */
export function mapTiles(
  { latitude, longitude }: { latitude: number; longitude: number },
  zoom: number,
  view: { width: number; height: number },
): Tile[] {
  const count = 2 ** zoom;
  const angle = (latitude * Math.PI) / 180;
  const x = ((longitude + 180) / 360) * count * TILE;
  const y = ((1 - Math.log(Math.tan(angle) + 1 / Math.cos(angle)) / Math.PI) / 2) * count * TILE;
  const [left, top] = [x - view.width / 2, y - view.height / 2];
  const tiles: Tile[] = [];
  for (let row = Math.floor(top / TILE); row * TILE < top + view.height; row += 1) {
    if (row < 0 || row >= count) continue;
    for (let column = Math.floor(left / TILE); column * TILE < left + view.width; column += 1) {
      // Around the date line, the map goes on at its other side.
      const wrapped = ((column % count) + count) % count;
      tiles.push({
        uri: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${row}.png`,
        left: Math.round(column * TILE - left),
        top: Math.round(row * TILE - top),
      });
    }
  }
  return tiles;
}
