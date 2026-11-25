import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Trophy } from "lucide-react";
import type {
  ComparisonWorkspaceCell,
  ComparisonWorkspaceCriterion,
  ComparisonWorkspaceEvidence,
} from "@charan-interiors/contracts";
import {
  useComparisonWorkspace,
  type ComparisonWorkspaceAction,
  type ComparisonWorkspaceOption,
} from "./comparisonWorkspaceState.js";

type RankedOption = ComparisonWorkspaceOption & { score: number | null };

export const ComparisonWorkspaceSkeleton: React.FC = () => (
  <section
    data-testid="comparison-workspace-skeleton"
    role="status"
    aria-label="Preparing comparison workspace"
    className="my-4 w-full space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 sm:p-5"
  >
    <header className="space-y-2">
      <div className="h-5 w-48 animate-pulse rounded bg-neutral-200 dark:bg-neutral-700" />
      <div className="h-3 w-64 max-w-full animate-pulse rounded bg-neutral-100 dark:bg-neutral-800" />
    </header>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="space-y-2 rounded-xl border border-neutral-200 p-3 dark:border-neutral-700"
        >
          <div className="h-3 w-20 animate-pulse rounded bg-neutral-200 dark:bg-neutral-700" />
          <div className="h-2 w-full animate-pulse rounded bg-neutral-100 dark:bg-neutral-800" />
        </div>
      ))}
    </div>
    <div className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-700">
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="grid grid-cols-3 gap-3 border-b border-neutral-100 p-3 last:border-b-0 dark:border-neutral-800"
        >
          {[0, 1, 2].map((column) => (
            <div
              key={column}
              className="h-3 animate-pulse rounded bg-neutral-100 dark:bg-neutral-800"
            />
          ))}
        </div>
      ))}
    </div>
  </section>
);

export function cellHasSourcedEvidence(
  cell: ComparisonWorkspaceCell,
  evidence: ComparisonWorkspaceEvidence[]
): boolean {
  const evidenceById = new Map(evidence.map((item) => [item.id, item]));
  return (cell.evidenceIds ?? []).some((id) => {
    const item = evidenceById.get(id);
    return item !== undefined && item.confidence !== "unsourced";
  });
}

export function cellNeedsUnsourcedBadge(
  cell: ComparisonWorkspaceCell,
  evidence: ComparisonWorkspaceEvidence[]
): boolean {
  return cell.score !== undefined && !cellHasSourcedEvidence(cell, evidence);
}

export function rankComparisonOptions(
  options: ComparisonWorkspaceOption[],
  criteria: ComparisonWorkspaceCriterion[],
  cells: ComparisonWorkspaceCell[]
): RankedOption[] {
  const cellByKey = new Map(
    cells.map((cell) => [`${cell.optionId}\u0000${cell.criterionId}`, cell])
  );

  return options
    .map((option) => {
      let weightedScore = 0;
      let totalWeight = 0;

      for (const criterion of criteria) {
        const score = cellByKey.get(`${option.id}\u0000${criterion.id}`)?.score;
        const weight = criterion.weight ?? 1;
        if (score === undefined || weight <= 0) continue;
        weightedScore += weight * score;
        totalWeight += weight;
      }

      return { ...option, score: totalWeight > 0 ? weightedScore / totalWeight : null };
    })
    .sort((left, right) => {
      if (left.score === null) return right.score === null ? 0 : 1;
      if (right.score === null) return -1;
      return right.score - left.score;
    });
}

export const ComparisonWorkspace: React.FC = () => {
  const { state, dispatch } = useComparisonWorkspace();
  const { data } = state;
  const rankedOptions = useMemo(
    () => rankComparisonOptions(data.options, data.criteria, data.cells),
    [data.options, data.criteria, data.cells]
  );
  const bestOptionId = rankedOptions[0]?.score === null ? undefined : rankedOptions[0]?.id;
  const visibleOptions = useMemo(() => {
    if (!state.sort) return rankedOptions;
    const { criterionId, direction } = state.sort;
    const cellByKey = new Map(
      data.cells.map((cell) => [`${cell.optionId}\u0000${cell.criterionId}`, cell])
    );
    return [...rankedOptions].sort((left, right) => {
      const leftValue =
        cellByKey.get(`${left.id}\u0000${criterionId}`)?.value ?? left.values[criterionId] ?? "";
      const rightValue =
        cellByKey.get(`${right.id}\u0000${criterionId}`)?.value ?? right.values[criterionId] ?? "";
      const comparison =
        typeof leftValue === "number" && typeof rightValue === "number"
          ? leftValue - rightValue
          : String(leftValue).localeCompare(String(rightValue), undefined, {
              numeric: true,
              sensitivity: "base",
            });
      return direction === "asc" ? comparison : -comparison;
    });
  }, [rankedOptions, state.sort, data.cells]);
  const evidenceById = useMemo(
    () => new Map(data.evidence.map((item) => [item.id, item])),
    [data.evidence]
  );
  const cellByKey = useMemo(
    () => new Map(data.cells.map((cell) => [`${cell.optionId}\u0000${cell.criterionId}`, cell])),
    [data.cells]
  );

  if (data.criteria.length === 0 || data.options.length === 0) return null;

  return (
    <section
      data-testid="comparison-workspace"
      className="my-4 w-full space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 sm:p-5"
    >
      <header className="space-y-1">
        <h3 className="font-serif text-lg font-normal tracking-tight text-neutral-900 dark:text-neutral-100">
          {data.title?.trim() || "Compare options"}
        </h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Adjust the weights to rank what matters most.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-[minmax(9rem,0.75fr)_minmax(0,2fr)]">
        <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          Sort options
        </div>
        <label className="sr-only" htmlFor="comparison-workspace-sort">
          Sort options
        </label>
        <select
          id="comparison-workspace-sort"
          className="min-h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100"
          value={state.sort ? `${state.sort.criterionId}:${state.sort.direction}` : "best"}
          onChange={(event) => {
            const [criterionId, direction] = event.target.value.split(":");
            if (criterionId === "best") {
              dispatch({ type: "clearSort", source: "user" });
              return;
            }
            dispatch({
              type: "sort",
              criterionId,
              direction: direction as "asc" | "desc",
              source: "user",
            });
          }}
        >
          <option value="best">Best match</option>
          {data.criteria.map((criterion) => (
            <React.Fragment key={criterion.id}>
              <option value={`${criterion.id}:desc`}>{criterion.name}: highest first</option>
              <option value={`${criterion.id}:asc`}>{criterion.name}: lowest first</option>
            </React.Fragment>
          ))}
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.criteria.map((criterion) => (
          <WeightControl key={criterion.id} criterion={criterion} dispatch={dispatch} />
        ))}
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
          disabled={state.past.length === 0}
          onClick={() => dispatch({ type: "undo" })}
        >
          Undo
        </button>
        <button
          type="button"
          className="rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
          disabled={state.future.length === 0}
          onClick={() => dispatch({ type: "redo" })}
        >
          Redo
        </button>
      </div>

      <div
        className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700"
        role="region"
        aria-label="Options by criteria"
        tabIndex={0}
      >
        <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
          <thead className="bg-neutral-50 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
            <tr>
              <th scope="col" className="px-3 py-3 font-semibold">
                Option
              </th>
              {data.criteria.map((criterion) => (
                <th scope="col" key={criterion.id} className="px-3 py-3 font-semibold">
                  <span>{criterion.name}</span>
                  {criterion.unit && (
                    <span className="ml-1 font-normal text-neutral-500">({criterion.unit})</span>
                  )}
                </th>
              ))}
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Weighted score
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {visibleOptions.map((option) => (
              <tr
                key={option.id}
                className={
                  option.id === bestOptionId
                    ? "bg-amber-50/50 dark:bg-amber-950/30"
                    : "bg-white dark:bg-neutral-900"
                }
              >
                <th
                  scope="row"
                  className="min-w-36 px-3 py-3 align-top font-medium text-neutral-900 dark:text-neutral-100"
                >
                  <span>{option.name}</span>
                  {option.id === bestOptionId && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                      <Trophy size={12} aria-hidden="true" />
                      Best match
                    </span>
                  )}
                </th>
                {data.criteria.map((criterion) => {
                  const cell = cellByKey.get(`${option.id}\u0000${criterion.id}`);
                  const linkedEvidence = (cell?.evidenceIds ?? [])
                    .map((id) => evidenceById.get(id))
                    .filter((item): item is ComparisonWorkspaceEvidence => Boolean(item));
                  const needsUnsourcedBadge = cell
                    ? cellNeedsUnsourcedBadge(cell, data.evidence)
                    : false;
                  return (
                    <td
                      key={criterion.id}
                      className="max-w-64 px-3 py-3 align-top text-neutral-700 dark:text-neutral-300"
                    >
                      <div>{cell ? String(cell.value) : (option.values[criterion.id] ?? "—")}</div>
                      {cell?.score !== undefined && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="tabular-nums text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                            Score {cell.score}/10
                          </span>
                          {needsUnsourcedBadge && (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                              Unsourced, estimate
                            </span>
                          )}
                        </div>
                      )}
                      {linkedEvidence.length > 0 && (
                        <div
                          className="mt-2 flex flex-wrap gap-1.5"
                          role="list"
                          aria-label="Evidence sources"
                        >
                          {linkedEvidence.map((item) => (
                            <EvidenceChip key={item.id} evidence={item} />
                          ))}
                        </div>
                      )}
                    </td>
                  );
                })}
                <td className="px-3 py-3 text-right align-top tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                  {option.score === null ? "—" : option.score.toFixed(1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const WeightControl: React.FC<{
  criterion: ComparisonWorkspaceCriterion;
  dispatch: React.Dispatch<ComparisonWorkspaceAction>;
}> = ({ criterion, dispatch }) => {
  const id = `comparison-weight-${criterion.id}`;
  const [weight, setWeight] = useState(criterion.weight ?? 1);
  const pointerActive = useRef(false);
  const pendingWeight = useRef(weight);

  useEffect(() => {
    setWeight(criterion.weight ?? 1);
  }, [criterion.weight]);

  const commitWeight = (nextWeight: number) =>
    dispatch({
      type: "setWeight",
      criterionId: criterion.id,
      weight: nextWeight,
      source: "user",
    });

  return (
    <div className="rounded-xl border border-neutral-200 p-3 dark:border-neutral-700">
      <div className="mb-2 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
          {criterion.name} weight
        </label>
        <output
          htmlFor={id}
          className="tabular-nums text-xs font-semibold text-neutral-700 dark:text-neutral-300"
        >
          {weight.toFixed(1)} / 10
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={10}
        step={0.5}
        value={weight}
        aria-label={`${criterion.name} weight`}
        className="h-8 w-full cursor-pointer accent-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:accent-neutral-100"
        onPointerDown={() => {
          pointerActive.current = true;
          pendingWeight.current = weight;
        }}
        onPointerUp={() => {
          if (!pointerActive.current) return;
          pointerActive.current = false;
          commitWeight(pendingWeight.current);
        }}
        onPointerCancel={() => {
          if (!pointerActive.current) return;
          pointerActive.current = false;
          commitWeight(pendingWeight.current);
        }}
        onChange={(event) => {
          const nextWeight = Number(event.target.value);
          setWeight(nextWeight);
          pendingWeight.current = nextWeight;
          if (!pointerActive.current) commitWeight(nextWeight);
        }}
      />
    </div>
  );
};

const EvidenceChip: React.FC<{ evidence: ComparisonWorkspaceEvidence }> = ({ evidence }) => {
  const label = evidence.source || evidence.claim;
  return evidence.url ? (
    <a
      role="listitem"
      className="inline-flex max-w-full items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[10px] text-neutral-700 underline-offset-2 hover:underline dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
      href={evidence.url}
      target="_blank"
      rel="noreferrer"
      title={evidence.claim}
    >
      <span className="truncate">{label}</span>
      <ExternalLink size={10} aria-hidden="true" />
    </a>
  ) : (
    <span
      role="listitem"
      className="inline-flex max-w-full rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[10px] text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
      title={evidence.claim}
    >
      <span className="truncate">{label}</span>
    </span>
  );
};
