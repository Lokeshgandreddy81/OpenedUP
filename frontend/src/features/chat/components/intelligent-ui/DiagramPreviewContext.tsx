import { createContext, useContext } from "react";

export interface DiagramPreview {
  title: string;
  svg: string;
}

export const DiagramPreviewContext = createContext<((preview: DiagramPreview) => void) | null>(
  null
);

export function useDiagramPreview() {
  return useContext(DiagramPreviewContext);
}
