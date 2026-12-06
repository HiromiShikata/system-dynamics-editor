import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SystemDynamicsLayoutCalculator } from '../domain/SystemDynamicsLayoutCalculator';
import type { SystemDynamicsModel } from '../domain/SystemDynamicsModel';
import {
  CLOUD_RADIUS,
  STOCK_HEIGHT,
  STOCK_WIDTH,
} from './FlowArrowTargetShapes';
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
  const arrows = parseFlowArrows(
    renderToStaticMarkup(<SystemDynamicsViewer model={model} />),
  );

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

  it('ends the arrow into a cloud on the cloud circle, not at its center', () => {
    const sink = findNode('sink-0');
    const { lineEnd, firstPolygonVertex } = arrows[1];

    expect(firstPolygonVertex).toEqual(lineEnd);
    expect(Math.hypot(lineEnd.x - sink.x, lineEnd.y - sink.y)).toBeCloseTo(
      CLOUD_RADIUS,
      9,
    );
  });
});
