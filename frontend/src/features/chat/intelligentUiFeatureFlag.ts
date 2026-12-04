export const INTELLIGENT_UI_V1_STORAGE_KEY = "intelligent_ui_v1";

export function resolveIntelligentUiV1Flag(environmentValue: string | undefined): boolean {
  if (environmentValue?.trim().toLowerCase() === "false") return false;
  return true;
}

export function isIntelligentUiV1Enabled(): boolean {
  try {
    if (
      typeof window !== "undefined" &&
      window.localStorage.getItem(INTELLIGENT_UI_V1_STORAGE_KEY) !== null
    ) {
      // Clear legacy persisted opt-out/opt-in overrides now that Intelligent UI is universally enabled.
      window.localStorage.removeItem(INTELLIGENT_UI_V1_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }

  return resolveIntelligentUiV1Flag(import.meta.env?.VITE_INTELLIGENT_UI_V1);
}
