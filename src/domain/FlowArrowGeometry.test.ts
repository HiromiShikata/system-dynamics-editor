import { describe, expect, it } from 'vitest';
import { CLOUD_SCALE, CloudOutline } from './CloudOutline';
import {
  FlowArrowGeometry,
  type FlowArrowTargetShape,
} from './FlowArrowGeometry';

const stockShape: FlowArrowTargetShape = {
  kind: 'rectangle',
  halfWidth: 40,
  halfHeight: 20,
};
const cloudShape: FlowArrowTargetShape = {
  kind: 'polygon',
  vertices: CloudOutline.vertices(),
};
const squareHalfSide = CLOUD_SCALE;
const squareShape: FlowArrowTargetShape = {
  kind: 'polygon',
  vertices: [
    { x: -squareHalfSide, y: -squareHalfSide },
    { x: squareHalfSide, y: -squareHalfSide },
    { x: squareHalfSide, y: squareHalfSide },
    { x: -squareHalfSide, y: squareHalfSide },
  ],
};

type Point = { x: number; y: number };

const distanceToSegment = (point: Point, a: Point, b: Point): number => {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const ratio = Math.max(
    0,
    Math.min(
      1,
      ((point.x - a.x) * abx + (point.y - a.y) * aby) / (abx * abx + aby * aby),
    ),
  );
  return Math.hypot(
    point.x - (a.x + abx * ratio),
    point.y - (a.y + aby * ratio),
  );
};

const distanceToPolygon = (point: Point, vertices: Point[]): number =>
  Math.min(
    ...vertices.map((vertex, index) =>
      distanceToSegment(point, vertex, vertices[(index + 1) % vertices.length]),
    ),
  );

const firstCrossingRatio = (from: Point, to: Point, vertices: Point[]) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const ratios = vertices.flatMap((a, index) => {
    const b = vertices[(index + 1) % vertices.length];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const denominator = dx * ey - dy * ex;
    if (Math.abs(denominator) < 1e-12) return [];
    const along = ((a.x - from.x) * ey - (a.y - from.y) * ex) / denominator;
    const across = ((a.x - from.x) * dy - (a.y - from.y) * dx) / denominator;
    return along >= 0 && along <= 1 && across >= 0 && across <= 1
      ? [along]
      : [];
  });
  return Math.min(...ratios);
};

describe('FlowArrowGeometry', () => {
  describe('calculateTipPoint for stock targets', () => {
    it.each([
      {
        name: 'horizontal approach from the left',
        from: { x: 0, y: 50 },
        to: { x: 100, y: 50 },
        expected: { x: 60, y: 50 },
      },
      {
        name: 'horizontal approach from the right',
        from: { x: 200, y: 50 },
        to: { x: 100, y: 50 },
        expected: { x: 140, y: 50 },
      },
      {
        name: 'vertical approach from above',
        from: { x: 100, y: 0 },
        to: { x: 100, y: 100 },
        expected: { x: 100, y: 80 },
      },
      {
        name: 'vertical approach from below',
        from: { x: 100, y: 200 },
        to: { x: 100, y: 100 },
        expected: { x: 100, y: 120 },
      },
      {
        name: 'diagonal approach hitting the top edge',
        from: { x: 0, y: 0 },
        to: { x: 100, y: 100 },
        expected: { x: 80, y: 80 },
      },
      {
        name: 'diagonal approach hitting the corner',
        from: { x: 0, y: 50 },
        to: { x: 100, y: 100 },
        expected: { x: 60, y: 80 },
      },
    ])('$name', ({ from, to, expected }) => {
      expect(
        FlowArrowGeometry.calculateTipPoint({ from, to, toShape: stockShape }),
      ).toEqual(expected);
    });
  });

  describe('calculateTipPoint for square polygon targets', () => {
    it.each([
      {
        name: 'horizontal approach from the left',
        from: { x: 0, y: 50 },
        to: { x: 100, y: 50 },
        expected: { x: 100 - squareHalfSide, y: 50 },
      },
      {
        name: 'diagonal approach hitting the corner',
        from: { x: 0, y: 0 },
        to: { x: 100, y: 100 },
        expected: { x: 100 - squareHalfSide, y: 100 - squareHalfSide },
      },
      {
        name: 'vertical approach from below',
        from: { x: 100, y: 300 },
        to: { x: 100, y: 100 },
        expected: { x: 100, y: 100 + squareHalfSide },
      },
    ])('$name', ({ from, to, expected }) => {
      const tip = FlowArrowGeometry.calculateTipPoint({
        from,
        to,
        toShape: squareShape,
      });

      expect(tip.x).toBeCloseTo(expected.x, 9);
      expect(tip.y).toBeCloseTo(expected.y, 9);
    });
  });

  describe('calculateTipPoint for cloud outline targets', () => {
    const to = { x: 100, y: 75 };
    const approachDistance = 1000;

    it.each(
      Array.from({ length: 12 }, (_, index) => ({
        degrees: index * 30,
      })),
    )(
      'touches the cloud outline when approached from $degrees degrees',
      ({ degrees }) => {
        const radians = (degrees * Math.PI) / 180;
        const from = {
          x: to.x + approachDistance * Math.cos(radians),
          y: to.y + approachDistance * Math.sin(radians),
        };
        const relativeVertices = CloudOutline.vertices();
        const absoluteVertices = relativeVertices.map((vertex) => ({
          x: to.x + vertex.x,
          y: to.y + vertex.y,
        }));

        const tip = FlowArrowGeometry.calculateTipPoint({
          from,
          to,
          toShape: cloudShape,
        });
        const expectedRatio = firstCrossingRatio(from, to, absoluteVertices);
        const tipRatio =
          Math.hypot(tip.x - from.x, tip.y - from.y) /
          Math.hypot(to.x - from.x, to.y - from.y);

        expect(distanceToPolygon(tip, absoluteVertices)).toBeLessThan(1e-6);
        expect(tipRatio).toBeCloseTo(expectedRatio, 9);
      },
    );
  });

  it('returns the target unchanged for a zero-length segment', () => {
    const to = { x: 17, y: 23 };
    expect(
      FlowArrowGeometry.calculateTipPoint({
        from: to,
        to,
        toShape: stockShape,
      }),
    ).toEqual(to);
  });

  it.each([
    { from: { x: 0, y: 0 }, to: { x: 100, y: 100 } },
    { from: { x: 0, y: 50 }, to: { x: 100, y: 100 } },
  ])('places the stock tip on its boundary', ({ from, to }) => {
    const tip = FlowArrowGeometry.calculateTipPoint({
      from,
      to,
      toShape: stockShape,
    });
    const boundaryValue = Math.max(
      Math.abs(tip.x - to.x) / 40,
      Math.abs(tip.y - to.y) / 20,
    );

    expect(boundaryValue).toBeCloseTo(1, 9);
  });
});
