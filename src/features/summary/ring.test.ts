import { arcPath, divideRing, partAt, pointOn } from './ring';

const FULL = 2 * Math.PI;
const sizes = (values: number[], smallest = 0.5) =>
  divideRing(values, smallest).map(({ from, to }) => to - from);

it('divides a circle by the values', () => {
  const [half, ...quarters] = sizes([50, 25, 25]);
  expect(half).toBeCloseTo(FULL / 2);
  quarters.forEach((size) => expect(size).toBeCloseTo(FULL / 4));
});

it('keeps small parts large enough, and takes that from the others', () => {
  const [large, medium, small, none] = sizes([600, 300, 5, 0]);
  expect(small).toBeCloseTo(0.5);
  expect(none).toBeCloseTo(0.5);
  expect(large).toBeCloseTo((medium ?? 0) * 2);
  expect(divideRing([600, 300, 5, 0], 0.5).at(-1)?.to).toBeCloseTo(FULL);
});

it('makes a part that became too small as large as the others that are', () => {
  // 0.52 on its own, and less once the smallest one has grown.
  const all = sizes([100, 9.2, 0.1]);
  expect(all[1]).toBeCloseTo(0.5);
  expect(all.reduce((sum, size) => sum + size, 0)).toBeCloseTo(FULL);
});

it('works for one value, for none, and for more than fit', () => {
  expect(sizes([10])[0]).toBeCloseTo(FULL);
  expect(sizes([])).toEqual([]);
  sizes(Array(20).fill(1)).forEach((size) => expect(size).toBeCloseTo(FULL / 20));
});

it('draws the long way round for more than half a circle', () => {
  expect(arcPath(100, 40, 0, Math.PI / 2)).toBe('M50.00 10.00A40 40 0 0 1 90.00 50.00');
  expect(arcPath(100, 40, 0, Math.PI * 1.5)).toBe('M50.00 10.00A40 40 0 1 1 10.00 50.00');
});

it('finds the part under a finger, also on both sides of the top', () => {
  const ring = { size: 272, radius: 108, reach: 30 };
  const parts = divideRing([50, 25, 25], 0.5);
  const at = (angle: number, radius = 108) => partAt(parts, ring, pointOn(272, radius, angle));
  expect(
    [0.01, Math.PI - 0.01, Math.PI + 0.01, 1.4 * Math.PI, FULL - 0.01].map((a) => at(a)),
  ).toEqual([0, 0, 1, 1, 2]);
  expect([at(1, 137), at(1, 80)]).toEqual([0, 0]);
  expect([at(1, 145), at(1, 60), at(1, 0)]).toEqual([undefined, undefined, undefined]);
});
