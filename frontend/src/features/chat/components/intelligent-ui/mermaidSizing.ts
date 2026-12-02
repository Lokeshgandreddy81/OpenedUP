/**
 * Wide Mermaid diagrams should scroll inside their own region rather than
 * shrink until node labels become unreadable. These thresholds keep the inline
 * chat render at a legible scale while leaving room for the expanded preview,
 * which is allowed to use its own (larger) width.
 */
export const MERMAID_SCROLL_THRESHOLD_PX = 900;
export const MERMAID_LEGIBLE_SCALE = 0.65;
export const MERMAID_MIN_WIDTH_CAP_PX = 1080;

export interface MermaidViewBoxSize {
  width: number;
  height: number;
}

export function parseMermaidViewBox(svg: string): MermaidViewBoxSize | null {
  const match = /\bviewBox="([-\d.]+)\s+([-\d.]+)\s+([\d.]+)\s+([\d.]+)"/i.exec(svg);
  if (!match) return null;
  const width = Number(match[3]);
  const height = Number(match[4]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }
  return { width, height };
}

export function computeMermaidMinWidth(viewWidth: number): number {
  if (!Number.isFinite(viewWidth) || viewWidth <= MERMAID_SCROLL_THRESHOLD_PX) return 0;
  return Math.min(MERMAID_MIN_WIDTH_CAP_PX, Math.round(viewWidth * MERMAID_LEGIBLE_SCALE));
}
