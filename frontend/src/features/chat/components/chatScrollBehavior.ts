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

export interface FollowLatestState {
  shouldFollow: boolean;
  observedUserMessageId?: string;
}

/**
 * Follow re-arms only when a new user turn arrives. Assistant streaming and
 * content resizes leave the state untouched, so a learner who scrolled up
 * during a response is not pulled back to the bottom.
 */
export function rearmFollowForNewUserTurn(
  state: FollowLatestState,
  latestUserMessageId: string | undefined
): FollowLatestState {
  if (latestUserMessageId === state.observedUserMessageId) return state;
  return { shouldFollow: true, observedUserMessageId: latestUserMessageId };
}

/** A manual scroll toggles follow based on whether the learner returned to the latest content. */
export function applyManualScrollFollow(
  state: FollowLatestState,
  metrics: ScrollMetrics
): FollowLatestState {
  const shouldFollow = isNearLatest(metrics);
  return shouldFollow === state.shouldFollow ? state : { ...state, shouldFollow };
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
