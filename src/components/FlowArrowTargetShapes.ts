import { CloudOutline } from '../domain/CloudOutline';
import type { FlowArrowTargetShape } from '../domain/FlowArrowGeometry';
import type { NodePosition } from '../domain/SystemDynamicsLayoutCalculator';

export const STOCK_WIDTH = 80;
export const STOCK_HEIGHT = 40;

export const FlowArrowTargetShapes = {
  forNodeType(type: NodePosition['type']): FlowArrowTargetShape {
    if (type === 'stock') {
      return {
        kind: 'rectangle',
        halfWidth: STOCK_WIDTH / 2,
        halfHeight: STOCK_HEIGHT / 2,
      };
    }
    return { kind: 'polygon', vertices: CloudOutline.vertices() };
  },
};
