export type FlowArrowPoint = { x: number; y: number };
export type FlowArrowTargetShape =
  | { kind: 'rectangle'; halfWidth: number; halfHeight: number }
  | { kind: 'circle'; radius: number };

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
      toShape.kind === 'rectangle'
        ? Math.min(
            Math.abs(unitX) > 0
              ? toShape.halfWidth / Math.abs(unitX)
              : Infinity,
            Math.abs(unitY) > 0
              ? toShape.halfHeight / Math.abs(unitY)
              : Infinity,
          )
        : toShape.radius;

    return {
      x: to.x - unitX * boundaryDistance,
      y: to.y - unitY * boundaryDistance,
    };
  },
};
