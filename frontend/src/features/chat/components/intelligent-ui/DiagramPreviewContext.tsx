import { createContext, useContext } from "react";

export interface DiagramPreview {
  id: string;
  title: string;
  svg: string;
}

export interface DiagramPreviewController {
  activeDiagramId: string | null;
  open: (preview: DiagramPreview) => void;
  close: () => void;
}

export const DiagramPreviewContext = createContext<DiagramPreviewController | null>(null);

export function useDiagramPreview() {
  return useContext(DiagramPreviewContext);
}
