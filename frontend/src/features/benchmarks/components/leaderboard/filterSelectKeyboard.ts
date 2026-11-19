export type FilterNavigationKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

export function getNextFilterOptionIndex(
  currentIndex: number,
  key: FilterNavigationKey,
  optionCount: number
): number {
  if (optionCount <= 0) return -1;
  if (key === "Home") return 0;
  if (key === "End") return optionCount - 1;

  const current = Math.max(0, Math.min(currentIndex, optionCount - 1));
  if (key === "ArrowDown") return Math.min(current + 1, optionCount - 1);
  return Math.max(current - 1, 0);
}
