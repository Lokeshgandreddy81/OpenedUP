import React, { useState } from "react";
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
      <WorkspaceWithTextSwitch data={initialData} />
    </ComparisonWorkspaceProvider>
  );
};

const WorkspaceWithTextSwitch: React.FC<{
  data: NonNullable<ReturnType<typeof comparisonPayloadToWorkspace>>;
}> = ({ data }) => {
  const [showText, setShowText] = useState(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:border-neutral-600 dark:text-neutral-200 dark:hover:bg-neutral-800"
        onClick={() => setShowText((current) => !current)}
      >
        {showText ? "Back to comparison workspace" : "Switch to text"}
      </button>
      {showText ? (
        <EducationalTableRenderer data={workspaceAsLegacyTable(data)} />
      ) : (
        <ComparisonWorkspace />
      )}
    </div>
  );
};

function workspaceAsLegacyTable(
  data: NonNullable<ReturnType<typeof comparisonPayloadToWorkspace>>
): ComparisonTablePayload {
  return {
    type: "comparison_table",
    title: data.title,
    columns: data.options.map((option) => ({ key: option.id, header: option.name })),
    rows: data.criteria.map((criterion) => ({
      criterion: criterion.name,
      ...Object.fromEntries(
        data.options.map((option) => [
          option.id,
          String(
            data.cells.find(
              (cell) => cell.optionId === option.id && cell.criterionId === criterion.id
            )?.value ??
              option.values[criterion.id] ??
              ""
          ),
        ])
      ),
    })),
    takeaway: data.recommendation?.rationale,
  };
}
