const FULL = 2 * Math.PI;

/**
 * Divides a circle, from the top and to the right. Every part gets at least `smallest`, in
 * radians, so that it can be seen and tapped, and the larger ones share what is left.
 */
export function divideRing(
  values: readonly number[],
  smallest: number,
): { from: number; to: number }[] {
  const least = Math.min(smallest, FULL / Math.max(1, values.length));
  const isSmall = values.map(() => false);
  let perValue = 0;
  for (let changed = true; changed;) {
    changed = false;
    const total = values.reduce((sum, value, index) => (isSmall[index] ? sum : sum + value), 0);
    const left = FULL - least * isSmall.filter(Boolean).length;
    perValue = total > 0 ? left / total : 0;
    values.forEach((value, index) => {
      if (isSmall[index] || value * perValue >= least) return;
      isSmall[index] = true;
      changed = true;
    });
  }
  let end = 0;
  return values.map((value, index) => {
    const from = end;
    end += isSmall[index] ? least : value * perValue;
    return { from, to: end };
  });
}

/** A place on a circle around the middle of a square. */
export const pointOn = (size: number, radius: number, angle: number) => {
  'worklet';
  return { x: size / 2 + radius * Math.sin(angle), y: size / 2 - radius * Math.cos(angle) };
};

/** Which part of a ring is at a place, if any. `reach` is how far from the line still counts. */
export function partAt(
  parts: readonly { from: number; to: number }[],
  { size, radius, reach }: { size: number; radius: number; reach: number },
  { x, y }: { x: number; y: number },
): number | undefined {
  const [right, up] = [x - size / 2, size / 2 - y];
  if (Math.abs(Math.hypot(right, up) - radius) > reach) return undefined;
  const angle = (Math.atan2(right, up) + FULL) % FULL;
  const index = parts.findIndex(({ from, to }) => angle >= from && angle < to);
  return index === -1 ? undefined : index;
}

/** The line along a part of a circle, for an SVG path. */
export function arcPath(size: number, radius: number, from: number, to: number): string {
  'worklet';
  const [start, end] = [pointOn(size, radius, from), pointOn(size, radius, to)];
  const isLarge = to - from > Math.PI ? 1 : 0;
  const round = (value: number) => value.toFixed(2);
  return `M${round(start.x)} ${round(start.y)}A${radius} ${radius} 0 ${isLarge} 1 ${round(end.x)} ${round(end.y)}`;
}
