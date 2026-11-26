import React, { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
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

export const ComparisonTableSurface: React.FC<{
  data: ComparisonTablePayload;
  userId?: string | null;
  onSelectSuggestion?: (prompt: string) => void;
}> = ({ data, userId = null, onSelectSuggestion }) => {
  if (resolveComparisonTableSurface(data, isIntelligentUiV1Enabled()) === "legacy") {
    return <EducationalTableRenderer data={data} />;
  }

  const initialData = comparisonPayloadToWorkspace(data);
  if (!initialData) return <EducationalTableRenderer data={data} />;

  return (
    <ComparisonWorkspaceProvider initialData={initialData}>
      <WorkspaceWithTextSwitch
        data={initialData}
        userId={userId}
        onSelectSuggestion={onSelectSuggestion}
      />
    </ComparisonWorkspaceProvider>
  );
};

const WorkspaceWithTextSwitch: React.FC<{
  data: NonNullable<ReturnType<typeof comparisonPayloadToWorkspace>>;
  userId: string | null;
  onSelectSuggestion?: (prompt: string) => void;
}> = ({ data, userId, onSelectSuggestion }) => {
  const [showText, setShowText] = useState(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-pressed={showText}
        className="inline-flex items-center gap-2 rounded-lg bg-neutral-100 px-3 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-200 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2"
        onClick={() => setShowText((current) => !current)}
      >
        <ArrowLeftRight size={14} strokeWidth={2} aria-hidden="true" />
        {showText ? "Back to comparison workspace" : "Switch to text"}
      </button>
      {showText ? (
        <EducationalTableRenderer data={workspaceAsLegacyTable(data)} />
      ) : (
        <ComparisonWorkspace
          onAskFollowUp={onSelectSuggestion}
          onSaveSnapshot={async ({ title, payload, markdown }) => {
            const { persistArtifactItem } = await import("../../artifacts");
            await persistArtifactItem(
              {
                title: title.slice(0, 100),
                category: "Documents",
                language: "markdown",
                content: `${markdown}\n\n\`\`\`sara-ui:table\n${JSON.stringify(payload)}\n\`\`\``,
                isShared: false,
              },
              userId
            );
          }}
        />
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
