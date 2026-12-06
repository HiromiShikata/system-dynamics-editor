import { describe, expect, it } from 'vitest';
import { CloudOutline } from '../domain/CloudOutline';
import type { FlowArrowTargetShape } from '../domain/FlowArrowGeometry';
import type { NodePosition } from '../domain/SystemDynamicsLayoutCalculator';
import { FlowArrowTargetShapes } from './FlowArrowTargetShapes';

describe('FlowArrowTargetShapes.forNodeType', () => {
  it('maps each node type to the shape the arrow targets', () => {
    const cases: {
      type: NodePosition['type'];
      expected: FlowArrowTargetShape;
    }[] = [
      {
        type: 'stock',
        expected: { kind: 'rectangle', halfWidth: 40, halfHeight: 20 },
      },
      {
        type: 'source',
        expected: { kind: 'polygon', vertices: CloudOutline.vertices() },
      },
      {
        type: 'sink',
        expected: { kind: 'polygon', vertices: CloudOutline.vertices() },
      },
    ];
    for (const { type, expected } of cases) {
      expect(FlowArrowTargetShapes.forNodeType(type)).toEqual(expected);
    }
  });
});
