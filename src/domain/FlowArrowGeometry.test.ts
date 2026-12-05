import { describe, expect, it } from 'vitest';
import {
  FlowArrowGeometry,
  type FlowArrowTargetShape,
} from './FlowArrowGeometry';

const stockShape: FlowArrowTargetShape = {
  kind: 'rectangle',
  halfWidth: 40,
  halfHeight: 20,
};
const cloudShape: FlowArrowTargetShape = { kind: 'circle', radius: 28 };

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
        name: 'diagonal approach hitting the side edge',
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

  describe('calculateTipPoint for cloud targets', () => {
    it.each([
      {
        shape: 'source' as const,
        from: { x: 0, y: 50 },
        to: { x: 100, y: 50 },
        expected: { x: 72, y: 50 },
      },
      {
        shape: 'sink' as const,
        from: { x: 0, y: 0 },
        to: { x: 100, y: 75 },
        expected: { x: 100 - (28 * 4) / 5, y: 75 - (28 * 3) / 5 },
      },
    ])('$shape uses the cloud boundary', ({ from, to, expected }) => {
      expect(
        FlowArrowGeometry.calculateTipPoint({
          from,
          to,
          toShape: cloudShape,
        }),
      ).toEqual(expected);
    });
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
    {
      shape: 'stock' as const,
      from: { x: 0, y: 0 },
      to: { x: 100, y: 100 },
    },
    {
      shape: 'stock' as const,
      from: { x: 0, y: 50 },
      to: { x: 100, y: 100 },
    },
    {
      shape: 'source' as const,
      from: { x: 0, y: 0 },
      to: { x: 100, y: 75 },
    },
    {
      shape: 'sink' as const,
      from: { x: 0, y: 50 },
      to: { x: 100, y: 50 },
    },
  ])('places the $shape tip on its boundary', ({ shape, from, to }) => {
    const tip = FlowArrowGeometry.calculateTipPoint({
      from,
      to,
      toShape: shape === 'stock' ? stockShape : cloudShape,
    });
    const dx = tip.x - to.x;
    const dy = tip.y - to.y;
    const boundaryValue =
      shape === 'stock'
        ? Math.max(Math.abs(dx) / 40, Math.abs(dy) / 20)
        : Math.hypot(dx, dy) / 28;

    expect(boundaryValue).toBeCloseTo(1, 9);
  });
});
