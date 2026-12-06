import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SystemDynamicsLayoutCalculator } from '../domain/SystemDynamicsLayoutCalculator';
import type { SystemDynamicsModel } from '../domain/SystemDynamicsModel';
import { STOCK_HEIGHT, STOCK_WIDTH } from './FlowArrowTargetShapes';
import { SystemDynamicsViewer } from './SystemDynamicsViewer';

const model: SystemDynamicsModel = {
  stocks: [
    { id: 'stock-0', name: 'inventory' },
    { id: 'stock-1', name: 'backlog' },
  ],
  flows: [
    {
      id: 'flow-0',
      name: 'source to inventory',
      fromId: 'source-0',
      toId: 'stock-0',
    },
    {
      id: 'flow-1',
      name: 'inventory to sink',
      fromId: 'stock-0',
      toId: 'sink-0',
    },
  ],
  sourceSinks: [
    { id: 'source-0', name: 'source' },
    { id: 'sink-0', name: 'sink' },
  ],
};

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

type RenderedFlowArrow = { lineEnd: Point; firstPolygonVertex: Point };

const parseFlowArrows = (markup: string): RenderedFlowArrow[] =>
  Array.from(
    markup.matchAll(
      /<line x1="[^"]+" y1="[^"]+" x2="([^"]+)" y2="([^"]+)"[^>]*><\/line><polygon points="([^," ]+),([^," ]+) /g,
    ),
  ).map(([, lineX, lineY, vertexX, vertexY]) => ({
    lineEnd: { x: Number(lineX), y: Number(lineY) },
    firstPolygonVertex: { x: Number(vertexX), y: Number(vertexY) },
  }));

const layout = SystemDynamicsLayoutCalculator.calculate(model);
const findNode = (id: string) => {
  const node = layout.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`node ${id} missing from layout`);
  return node;
};

describe('SystemDynamicsViewer flow arrow tips', () => {
  const markup = renderToStaticMarkup(<SystemDynamicsViewer model={model} />);
  const arrows = parseFlowArrows(markup);

  it('renders one arrow per flow', () => {
    expect(arrows).toHaveLength(2);
  });

  it('ends the arrow into a stock on the stock rectangle boundary, not at its center', () => {
    const stock = findNode('stock-0');
    const { lineEnd, firstPolygonVertex } = arrows[0];
    const offsetX = Math.abs(lineEnd.x - stock.x);
    const offsetY = Math.abs(lineEnd.y - stock.y);
    const halfWidth = STOCK_WIDTH / 2;
    const halfHeight = STOCK_HEIGHT / 2;

    expect(firstPolygonVertex).toEqual(lineEnd);
    expect(offsetX).toBeLessThanOrEqual(halfWidth + 1e-9);
    expect(offsetY).toBeLessThanOrEqual(halfHeight + 1e-9);
    expect(
      Math.abs(offsetX - halfWidth) < 1e-9 ||
        Math.abs(offsetY - halfHeight) < 1e-9,
    ).toBe(true);
  });

  const horizontalModel: SystemDynamicsModel = {
    stocks: [{ id: 'stock-0', name: 'inventory' }],
    flows: [
      { id: 'flow-0', name: 'in', fromId: 'source-0', toId: 'stock-0' },
      { id: 'flow-1', name: 'out', fromId: 'stock-0', toId: 'sink-0' },
    ],
    sourceSinks: [
      { id: 'source-0', name: 'source' },
      { id: 'sink-0', name: 'sink' },
    ],
  };

  it.each([
    { name: 'diagonal approach', cloudModel: model },
    { name: 'horizontal approach', cloudModel: horizontalModel },
  ])(
    'ends the arrow into a cloud on the drawn outline along the arrow axis ($name)',
    ({ cloudModel }) => {
      const cloudLayout = SystemDynamicsLayoutCalculator.calculate(cloudModel);
      const nodeOf = (id: string) => {
        const node = cloudLayout.nodes.find((n) => n.id === id);
        if (!node) throw new Error(`node ${id} missing from layout`);
        return node;
      };
      const cloudMarkup = renderToStaticMarkup(
        <SystemDynamicsViewer model={cloudModel} />,
      );
      const { lineEnd, firstPolygonVertex } = parseFlowArrows(cloudMarkup)[1];
      const from = nodeOf('stock-0');
      const sink = nodeOf('sink-0');
      const cloudPathData = Array.from(
        cloudMarkup.matchAll(/<path d="([^"]+)"/g),
        (match) => match[1],
      ).filter((pathData) => {
        const { start } = parsePathData(pathData);
        return Math.hypot(start.x - sink.x, start.y - sink.y) < 100;
      });
      expect(cloudPathData).toHaveLength(1);
      const outline = samplePath(cloudPathData[0]);
      const box = boundingBoxOf(outline);
      const distanceToOutline = Math.min(
        ...outline.map((point) =>
          Math.hypot(point.x - lineEnd.x, point.y - lineEnd.y),
        ),
      );
      const axisLength = Math.hypot(sink.x - from.x, sink.y - from.y);
      const unit = {
        x: (sink.x - from.x) / axisLength,
        y: (sink.y - from.y) / axisLength,
      };
      const offAxis =
        (lineEnd.x - from.x) * unit.y - (lineEnd.y - from.y) * unit.x;
      const beyond = {
        x: lineEnd.x + 0.5 * unit.x,
        y: lineEnd.y + 0.5 * unit.y,
      };
      const isInside = outline.reduce((inside, a, index) => {
        const b = outline[(index + 1) % outline.length];
        const crosses =
          a.y > beyond.y !== b.y > beyond.y &&
          beyond.x < ((b.x - a.x) * (beyond.y - a.y)) / (b.y - a.y) + a.x;
        return crosses ? !inside : inside;
      }, false);

      expect(firstPolygonVertex).toEqual(lineEnd);
      expect(lineEnd.x).toBeGreaterThanOrEqual(box.minX - 0.05);
      expect(lineEnd.x).toBeLessThanOrEqual(box.maxX + 0.05);
      expect(lineEnd.y).toBeGreaterThanOrEqual(box.minY - 0.05);
      expect(lineEnd.y).toBeLessThanOrEqual(box.maxY + 0.05);
      expect(distanceToOutline).toBeLessThan(0.05);
      expect(Math.abs(offAxis)).toBeLessThan(1e-6);
      expect(isInside).toBe(true);
    },
  );
});
