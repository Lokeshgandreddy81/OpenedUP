import { useEffect, useMemo, useState } from "react";
import type { LearningPlanSelection } from "../services/learningPlanSelection";
import {
  loadLearningPlanProgressOverview,
  type LearningPlanProgressOverview,
} from "../services/learningPlanProgress";
import {
  loadRawRoadmapConceptIndex,
  type RawConceptIndexMap,
} from "../services/roadmapConceptSearch";

export function useLearningPlanProgress(
  selection: LearningPlanSelection,
  userId?: string | null
): LearningPlanProgressOverview | null {
  const hasTracks = Boolean(
    selection.primaryRoleId || selection.skillIds.length || selection.bestPracticeIds.length
  );

  const [rawIndex, setRawIndex] = useState<RawConceptIndexMap | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!hasTracks || rawIndex !== null) return;
    let cancelled = false;
    void loadRawRoadmapConceptIndex()
      .then((loaded) => {
        if (!cancelled) setRawIndex(loaded);
      })
      .catch(() => {
        // Keep plan builder functional even if concept index is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [hasTracks, rawIndex]);

  useEffect(() => {
    const onProgressUpdate = () => setRevision((r) => r + 1);
    window.addEventListener("sara-roadmap-progress-update", onProgressUpdate);
    return () => window.removeEventListener("sara-roadmap-progress-update", onProgressUpdate);
  }, []);

  return useMemo(() => {
    if (!hasTracks || !rawIndex) return null;
    void revision;
    return loadLearningPlanProgressOverview(selection, rawIndex, userId);
  }, [hasTracks, rawIndex, selection, userId, revision]);
}
