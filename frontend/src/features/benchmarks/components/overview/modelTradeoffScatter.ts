export interface TradeoffPlotPointInput<TModel> {
  model: TModel;
  score: number;
  cost: number;
}

export interface TradeoffPlottedPoint<TModel> extends TradeoffPlotPointInput<TModel> {
  x: number;
  y: number;
  visibleX: number;
  visibleY: number;
  isTied: boolean;
  tiedCount: number;
}

export interface TradeoffChartGeometry {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
}

/**
 * Projects model (cost, score) points into SVG coordinates, fanning exact ties evenly
 * within plot bounds so every model remains individually targetable.
 */
export function buildTradeoffPlottedPoints<TModel extends { id: string }>(
  points: ReadonlyArray<TradeoffPlotPointInput<TModel>>,
  xForCost: (cost: number) => number,
  yForScore: (score: number) => number,
  geometry: TradeoffChartGeometry
): TradeoffPlottedPoint<TModel>[] {
  const minX = geometry.margin.left;
  const maxX = geometry.width - geometry.margin.right;
  const minY = geometry.margin.top;
  const maxY = geometry.height - geometry.margin.bottom;

  const groups = new Map<string, Array<TradeoffPlotPointInput<TModel>>>();
  for (const point of points) {
    const key = `${xForCost(point.cost).toFixed(2)}:${yForScore(point.score).toFixed(2)}`;
    const bucket = groups.get(key);
    if (bucket) bucket.push(point);
    else groups.set(key, [point]);
  }

  return points.map((point) => {
    const baseX = xForCost(point.cost);
    const baseY = yForScore(point.score);
    const key = `${baseX.toFixed(2)}:${baseY.toFixed(2)}`;
    const group = groups.get(key)!;
    const index = group.findIndex((candidate) => candidate.model.id === point.model.id);
    const angle = group.length > 1 ? (2 * Math.PI * index) / group.length : 0;
    const spread = group.length > 1 ? Math.min(8, 3.5 + group.length * 1.1) : 0;

    const visibleX = Math.max(minX, Math.min(maxX, baseX + Math.cos(angle) * spread));
    const visibleY = Math.max(minY, Math.min(maxY, baseY + Math.sin(angle) * spread));

    return {
      ...point,
      x: baseX,
      y: baseY,
      visibleX,
      visibleY,
      isTied: group.length > 1,
      tiedCount: group.length,
    };
  });
}

/**
 * Selects the closest plotted point to pointer SVG coordinates within `maxRadius`,
 * eliminating DOM-order hover stealing across dense scatter clusters.
 */
export function findNearestTradeoffPoint<TModel extends { id: string }>(
  points: ReadonlyArray<TradeoffPlottedPoint<TModel>>,
  pointerX: number,
  pointerY: number,
  maxRadius = 28
): TradeoffPlottedPoint<TModel> | null {
  if (!Number.isFinite(pointerX) || !Number.isFinite(pointerY)) return null;

  let nearest: TradeoffPlottedPoint<TModel> | null = null;
  let bestDistSq = maxRadius * maxRadius;

  for (const point of points) {
    const dx = point.visibleX - pointerX;
    const dy = point.visibleY - pointerY;
    const distSq = dx * dx + dy * dy;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      nearest = point;
    }
  }

  return nearest;
}
