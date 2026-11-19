export const LATEST_SCROLL_THRESHOLD_PX = 112;

export interface ScrollMetrics {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}

export interface ScrollAnchor {
  element: {
    isConnected: boolean;
    getBoundingClientRect(): { top: number };
  };
  viewportOffset: number;
  resolveElement?: () => ScrollAnchor["element"] | null;
}

export interface ScrollContainer {
  scrollTop: number;
  getBoundingClientRect(): { top: number };
}

export function isNearLatest({ scrollHeight, scrollTop, clientHeight }: ScrollMetrics): boolean {
  return scrollHeight - scrollTop - clientHeight < LATEST_SCROLL_THRESHOLD_PX;
}

export function getScrollAnchorAdjustment(previousOffset: number, currentOffset: number): number {
  return currentOffset - previousOffset;
}

export function preserveScrollAnchor(
  scrollContainer: ScrollContainer,
  anchor: ScrollAnchor
): number {
  const element = anchor.element.isConnected ? anchor.element : anchor.resolveElement?.();
  if (!element?.isConnected) return 0;
  const currentOffset =
    element.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top;
  const adjustment = getScrollAnchorAdjustment(anchor.viewportOffset, currentOffset);
  if (adjustment !== 0) scrollContainer.scrollTop += adjustment;
  return adjustment;
}
