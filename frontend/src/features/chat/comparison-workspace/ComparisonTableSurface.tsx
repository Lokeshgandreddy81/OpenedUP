import React from "react";
import type { ComparisonTablePayload } from "@charan-interiors/contracts";
import { isIntelligentUiV1Enabled } from "../intelligentUiFeatureFlag.js";
import { EducationalTableRenderer } from "../components/intelligent-ui/EducationalTableRenderer.js";
import { ComparisonWorkspace } from "./ComparisonWorkspace.js";
import {
  comparisonPayloadToWorkspace,
  ComparisonWorkspaceProvider,
} from "./comparisonWorkspaceState.js";

export function resolveComparisonTableSurface(
  payload: ComparisonTablePayload,
  featureEnabled: boolean
): "legacy" | "workspace" {
  return featureEnabled && comparisonPayloadToWorkspace(payload) ? "workspace" : "legacy";
}

export const ComparisonTableSurface: React.FC<{ data: ComparisonTablePayload }> = ({ data }) => {
  if (resolveComparisonTableSurface(data, isIntelligentUiV1Enabled()) === "legacy") {
    return <EducationalTableRenderer data={data} />;
  }

  const initialData = comparisonPayloadToWorkspace(data);
  if (!initialData) return <EducationalTableRenderer data={data} />;

  return (
    <ComparisonWorkspaceProvider initialData={initialData}>
      <ComparisonWorkspace />
    </ComparisonWorkspaceProvider>
  );
};
