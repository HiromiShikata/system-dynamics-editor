export type FlowArrowPoint = { x: number; y: number };
export type FlowArrowTargetShape = 'stock' | 'source' | 'sink';

export const STOCK_WIDTH = 80;
export const STOCK_HEIGHT = 40;
export const CLOUD_RADIUS = 28;

export const FlowArrowGeometry = {
  calculateTipPoint({
    from,
    to,
    toShape,
  }: {
    from: FlowArrowPoint;
    to: FlowArrowPoint;
    toShape: FlowArrowTargetShape;
  }): FlowArrowPoint {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) return to;

    const unitX = dx / length;
    const unitY = dy / length;
    const boundaryDistance =
      toShape === 'stock'
        ? Math.min(
            Math.abs(unitX) > 0 ? STOCK_WIDTH / 2 / Math.abs(unitX) : Infinity,
            Math.abs(unitY) > 0
              ? STOCK_HEIGHT / 2 / Math.abs(unitY)
              : Infinity,
          )
        : CLOUD_RADIUS;

    return {
      x: to.x - unitX * boundaryDistance,
      y: to.y - unitY * boundaryDistance,
    };
  },
};
