export function formatSubagentDuration(seconds: number) {
  const totalSeconds = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, "0");

  if (totalSeconds < 60) return `${totalSeconds}s`;
  if (totalSeconds < 3_600) return `${Math.floor(totalSeconds / 60)}m ${pad(totalSeconds % 60)}s`;
  return `${Math.floor(totalSeconds / 3_600)}h ${pad(Math.floor(totalSeconds / 60) % 60)}m`;
}
