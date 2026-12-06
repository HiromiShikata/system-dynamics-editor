export const CLOUD_SCALE = 28;

const SAMPLES_PER_ARC = 64;

type CloudPoint = { x: number; y: number };

type CloudArc = {
  radiusFactor: number;
  deltaXFactor: number;
  deltaYFactor: number;
};

const START_FACTOR: CloudPoint = { x: -0.3, y: 0.5 };

const ARCS: CloudArc[] = [
  { radiusFactor: 0.4, deltaXFactor: -0.4, deltaYFactor: -0.5 },
  { radiusFactor: 0.35, deltaXFactor: 0.2, deltaYFactor: -0.45 },
  { radiusFactor: 0.5, deltaXFactor: 0.9, deltaYFactor: 0.1 },
  { radiusFactor: 0.35, deltaXFactor: 0.1, deltaYFactor: 0.5 },
  { radiusFactor: 0.3, deltaXFactor: -0.3, deltaYFactor: 0.3 },
];

const sampleArc = ({
  from,
  arc,
}: {
  from: CloudPoint;
  arc: CloudArc;
}): { points: CloudPoint[]; end: CloudPoint } => {
  const radius = CLOUD_SCALE * arc.radiusFactor;
  const deltaX = CLOUD_SCALE * arc.deltaXFactor;
  const deltaY = CLOUD_SCALE * arc.deltaYFactor;
  const end = { x: from.x + deltaX, y: from.y + deltaY };
  const chordLength = Math.hypot(deltaX, deltaY);
  const centerOffset = Math.sqrt(
    Math.max(0, radius ** 2 - (chordLength / 2) ** 2),
  );
  const center = {
    x: (from.x + end.x) / 2 + (centerOffset * -deltaY) / chordLength,
    y: (from.y + end.y) / 2 + (centerOffset * deltaX) / chordLength,
  };
  const startAngle = Math.atan2(from.y - center.y, from.x - center.x);
  let sweepAngle = Math.atan2(end.y - center.y, end.x - center.x) - startAngle;
  while (sweepAngle <= 0) sweepAngle += 2 * Math.PI;
  const points = Array.from({ length: SAMPLES_PER_ARC }, (_, index) => {
    const angle = startAngle + (sweepAngle * index) / SAMPLES_PER_ARC;
    return {
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    };
  });
  return { points, end };
};

export const CloudOutline = {
  svgPathData(center: CloudPoint): string {
    return [
      `M ${center.x + CLOUD_SCALE * START_FACTOR.x} ${center.y + CLOUD_SCALE * START_FACTOR.y}`,
      ...ARCS.map(
        (arc) =>
          `a ${CLOUD_SCALE * arc.radiusFactor} ${CLOUD_SCALE * arc.radiusFactor} 0 0 1 ${CLOUD_SCALE * arc.deltaXFactor} ${CLOUD_SCALE * arc.deltaYFactor}`,
      ),
      'Z',
    ].join(' ');
  },

  vertices(): CloudPoint[] {
    let current = {
      x: CLOUD_SCALE * START_FACTOR.x,
      y: CLOUD_SCALE * START_FACTOR.y,
    };
    const vertices: CloudPoint[] = [];
    for (const arc of ARCS) {
      const sampled = sampleArc({ from: current, arc });
      vertices.push(...sampled.points);
      current = sampled.end;
    }
    return vertices;
  },
};
