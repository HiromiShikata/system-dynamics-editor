import { describe, expect, it } from 'vitest';
import { CLOUD_SCALE, CloudOutline } from './CloudOutline';

type Point = { x: number; y: number };
type ParsedArc = { radius: number; dx: number; dy: number };
type ParsedPath = { start: Point; arcs: ParsedArc[] };

const parsePathData = (pathData: string): ParsedPath => {
  const tokens = pathData.trim().split(/\s+/);
  if (tokens[0] !== 'M') throw new Error('path data must start with M');
  const start = { x: Number(tokens[1]), y: Number(tokens[2]) };
  const arcs: ParsedArc[] = [];
  let index = 3;
  while (tokens[index] === 'a') {
    const [rx, ry, , largeArc, sweep, dx, dy] = tokens
      .slice(index + 1, index + 8)
      .map(Number);
    if (rx !== ry) throw new Error('arc must be circular');
    if (largeArc !== 0 || sweep !== 1) throw new Error('unexpected arc flags');
    arcs.push({ radius: rx, dx, dy });
    index += 8;
  }
  if (tokens[index] !== 'Z' || index !== tokens.length - 1) {
    throw new Error('path data must end with Z');
  }
  return { start, arcs };
};

const SAMPLES_PER_ARC = 4000;

const samplePath = (pathData: string): Point[] => {
  const { start, arcs } = parsePathData(pathData);
  const points: Point[] = [start];
  let current = start;
  for (const arc of arcs) {
    const end = { x: current.x + arc.dx, y: current.y + arc.dy };
    const mid = { x: (current.x + end.x) / 2, y: (current.y + end.y) / 2 };
    const half = Math.hypot(arc.dx, arc.dy) / 2;
    const offset = Math.sqrt(Math.max(0, arc.radius ** 2 - half ** 2));
    const normal = { x: -arc.dy / (2 * half), y: arc.dx / (2 * half) };
    const candidates = [1, -1].map((sign) => ({
      x: mid.x + sign * offset * normal.x,
      y: mid.y + sign * offset * normal.y,
    }));
    const center = candidates.filter((candidate) => {
      const sx = current.x - candidate.x;
      const sy = current.y - candidate.y;
      const ex = end.x - candidate.x;
      const ey = end.y - candidate.y;
      return sx * ey - sy * ex > 0;
    })[0];
    const startAngle = Math.atan2(current.y - center.y, current.x - center.x);
    const endAngle = Math.atan2(end.y - center.y, end.x - center.x);
    let sweepAngle = endAngle - startAngle;
    while (sweepAngle <= 0) sweepAngle += 2 * Math.PI;
    for (let step = 1; step <= SAMPLES_PER_ARC; step += 1) {
      const angle = startAngle + (sweepAngle * step) / SAMPLES_PER_ARC;
      points.push({
        x: center.x + arc.radius * Math.cos(angle),
        y: center.y + arc.radius * Math.sin(angle),
      });
    }
    current = end;
  }
  for (let step = 1; step < SAMPLES_PER_ARC; step += 1) {
    const ratio = step / SAMPLES_PER_ARC;
    points.push({
      x: current.x + (start.x - current.x) * ratio,
      y: current.y + (start.y - current.y) * ratio,
    });
  }
  return points;
};

const boundingBoxOf = (points: Point[]) => ({
  minX: Math.min(...points.map((p) => p.x)),
  maxX: Math.max(...points.map((p) => p.x)),
  minY: Math.min(...points.map((p) => p.y)),
  maxY: Math.max(...points.map((p) => p.y)),
});
const TOLERANCE = 0.05;

describe('CloudOutline', () => {
  describe('vertices', () => {
    it('matches the bounding box of the drawn path', () => {
      const vertexBox = boundingBoxOf(CloudOutline.vertices());
      const pathBox = boundingBoxOf(
        samplePath(CloudOutline.svgPathData({ x: 0, y: 0 })),
      );

      expect(Math.abs(vertexBox.minX - pathBox.minX)).toBeLessThan(TOLERANCE);
      expect(Math.abs(vertexBox.maxX - pathBox.maxX)).toBeLessThan(TOLERANCE);
      expect(Math.abs(vertexBox.minY - pathBox.minY)).toBeLessThan(TOLERANCE);
      expect(Math.abs(vertexBox.maxY - pathBox.maxY)).toBeLessThan(TOLERANCE);
    });

    it('samples every arc finely and begins at the path start', () => {
      const { start, arcs } = parsePathData(
        CloudOutline.svgPathData({ x: 0, y: 0 }),
      );
      const vertices = CloudOutline.vertices();

      expect(vertices.length).toBeGreaterThanOrEqual(32 * arcs.length);
      expect(
        Math.hypot(vertices[0].x - start.x, vertices[0].y - start.y),
      ).toBeLessThan(TOLERANCE);
    });
  });

  describe('svgPathData', () => {
    it('is the origin path translated by the centre', () => {
      const center = { x: 100, y: 50 };
      const origin = parsePathData(CloudOutline.svgPathData({ x: 0, y: 0 }));
      const moved = parsePathData(CloudOutline.svgPathData(center));

      expect(moved.start.x).toBeCloseTo(origin.start.x + center.x, 9);
      expect(moved.start.y).toBeCloseTo(origin.start.y + center.y, 9);
      expect(moved.arcs).toEqual(origin.arcs);
    });

    it('scales every dimension with CLOUD_SCALE', () => {
      const { start, arcs } = parsePathData(
        CloudOutline.svgPathData({ x: 0, y: 0 }),
      );
      const expectedStart = { x: -0.3 * CLOUD_SCALE, y: 0.5 * CLOUD_SCALE };
      const expectedArcs = [
        { radius: 0.4, dx: -0.4, dy: -0.5 },
        { radius: 0.35, dx: 0.2, dy: -0.45 },
        { radius: 0.5, dx: 0.9, dy: 0.1 },
        { radius: 0.35, dx: 0.1, dy: 0.5 },
        { radius: 0.3, dx: -0.3, dy: 0.3 },
      ].map((arc) => ({
        radius: arc.radius * CLOUD_SCALE,
        dx: arc.dx * CLOUD_SCALE,
        dy: arc.dy * CLOUD_SCALE,
      }));

      expect(start.x).toBeCloseTo(expectedStart.x, 9);
      expect(start.y).toBeCloseTo(expectedStart.y, 9);
      expect(arcs).toHaveLength(expectedArcs.length);
      arcs.forEach((arc, index) => {
        expect(arc.radius).toBeCloseTo(expectedArcs[index].radius, 9);
        expect(arc.dx).toBeCloseTo(expectedArcs[index].dx, 9);
        expect(arc.dy).toBeCloseTo(expectedArcs[index].dy, 9);
      });
    });
  });
});
