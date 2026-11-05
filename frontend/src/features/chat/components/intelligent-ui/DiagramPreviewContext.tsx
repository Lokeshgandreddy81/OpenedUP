import { createContext, useContext } from "react";

export interface DiagramPreview {
  id: string;
  title: string;
  svg: string;
  source: string;
  renderSource: (source: string) => Promise<string>;
}

export interface DiagramPreviewController {
  activeDiagramId: string | null;
  availableDiagrams: DiagramPreview[];
  register: (preview: DiagramPreview) => void;
  open: (preview: DiagramPreview) => void;
  close: () => void;
}

export const DiagramPreviewContext = createContext<DiagramPreviewController | null>(null);

export function useDiagramPreview() {
  return useContext(DiagramPreviewContext);
}
