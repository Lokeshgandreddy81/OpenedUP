export const INTELLIGENT_UI_V1_STORAGE_KEY = "intelligent_ui_v1";

export function resolveIntelligentUiV1Flag(
  environmentValue: string | undefined,
  localOverride: string | null
): boolean {
  if (localOverride === "true") return true;
  if (localOverride === "false") return false;
  return environmentValue?.trim().toLowerCase() === "true";
}

export function isIntelligentUiV1Enabled(): boolean {
  let localOverride: string | null = null;
  try {
    if (typeof window !== "undefined") {
      localOverride = window.localStorage.getItem(INTELLIGENT_UI_V1_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }

  return resolveIntelligentUiV1Flag(import.meta.env?.VITE_INTELLIGENT_UI_V1, localOverride);
}
