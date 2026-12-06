export type FlowArrowPoint = { x: number; y: number };
export type FlowArrowTargetShape =
  | { kind: 'rectangle'; halfWidth: number; halfHeight: number }
  | { kind: 'polygon'; vertices: FlowArrowPoint[] };

const findPolygonTip = ({
  from,
  to,
  vertices,
}: {
  from: FlowArrowPoint;
  to: FlowArrowPoint;
  vertices: FlowArrowPoint[];
}): FlowArrowPoint => {
  const directionX = to.x - from.x;
  const directionY = to.y - from.y;
  let nearestParameter = Infinity;
  vertices.forEach((vertex, index) => {
    const next = vertices[(index + 1) % vertices.length];
    const edgeStartX = to.x + vertex.x;
    const edgeStartY = to.y + vertex.y;
    const edgeX = next.x - vertex.x;
    const edgeY = next.y - vertex.y;
    const denominator = directionX * edgeY - directionY * edgeX;
    if (denominator === 0) return;
    const offsetX = edgeStartX - from.x;
    const offsetY = edgeStartY - from.y;
    const parameter = (offsetX * edgeY - offsetY * edgeX) / denominator;
    const edgeParameter =
      (offsetX * directionY - offsetY * directionX) / denominator;
    if (
      parameter < 0 ||
      parameter > 1 ||
      edgeParameter < 0 ||
      edgeParameter > 1
    )
      return;
    nearestParameter = Math.min(nearestParameter, parameter);
  });
  if (nearestParameter === Infinity) return to;
  return {
    x: from.x + directionX * nearestParameter,
    y: from.y + directionY * nearestParameter,
  };
};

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

    if (toShape.kind === 'polygon') {
      return findPolygonTip({ from, to, vertices: toShape.vertices });
    }

    const unitX = dx / length;
    const unitY = dy / length;
    const boundaryDistance = Math.min(
      Math.abs(unitX) > 0 ? toShape.halfWidth / Math.abs(unitX) : Infinity,
      Math.abs(unitY) > 0 ? toShape.halfHeight / Math.abs(unitY) : Infinity,
    );

    return {
      x: to.x - unitX * boundaryDistance,
      y: to.y - unitY * boundaryDistance,
    };
  },
};
