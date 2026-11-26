import React, { useState } from "react";
import { ARTIFICIAL_ANALYSIS_CODING_AGENT_LEADERBOARD } from "../data/aaCodingAgentLeaderboard";
import { BENCHMARK_MODELS } from "../data/benchmarkModels";

const normalizeModelName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\b(?:default\s+fallback|with\s+fallback|fallback)\b/g, " ")
    .replace(/\b\d{4}\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const modelIdForRow = (label: string): string | undefined => {
  const configuration = label.includes(" - ") ? label.slice(label.indexOf(" - ") + 3) : label;
  const primaryModel = configuration.split(" + ")[0];
  const normalizedConfiguration = normalizeModelName(primaryModel);
  return BENCHMARK_MODELS.find(
    (model) => normalizeModelName(model.name) === normalizedConfiguration
  )?.id;
};

const percent = (score: number, precision: "whole-percent" | undefined) =>
  `${(score * 100).toFixed(precision === "whole-percent" ? 0 : 2)}%`;
const dollars = (cost: number | null) =>
  cost == null ? "—" : cost < 0.01 ? `$${cost.toFixed(3)}` : `$${cost.toFixed(2)}`;
const minutes = (seconds: number) => `${(seconds / 60).toFixed(1)} min`;
const tokens = (count: number) => `${(count / 1_000_000).toFixed(2)}M`;

export interface ArtificialAnalysisCodingAgentLeaderboardProps {
  onSelectModel?: (modelId: string) => void;
}

export const ArtificialAnalysisCodingAgentLeaderboard: React.FC<
  ArtificialAnalysisCodingAgentLeaderboardProps
> = ({ onSelectModel }) => {
  const [showAllRows, setShowAllRows] = useState(true);
  const rows = [...ARTIFICIAL_ANALYSIS_CODING_AGENT_LEADERBOARD].sort((a, b) => b.index - a.index);

  return (
    <section className="overflow-hidden bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-5">
        <h3 className="font-serif text-lg font-normal tracking-tight text-neutral-900">
          Artificial Analysis leaderboard
        </h3>
        <a
          href="https://artificialanalysis.ai/agents/coding-agents"
          target="_blank"
          rel="noreferrer"
          aria-label="Open source coding agent leaderboard"
          className="inline-flex min-h-9 shrink-0 items-center bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-200 hover:text-neutral-950"
        >
          Source
        </a>
      </div>
      <p className="px-4 pb-3 text-xs leading-relaxed text-neutral-500 sm:px-5">
        Artificial Analysis reports {rows.length} measured configurations. This table includes the
        complete published set; other catalog variants do not have source results to add yet.
      </p>

      <div
        className="overflow-x-auto no-scrollbar"
        data-mobile-horizontal-scroll="intentional"
        role="region"
        aria-label="Full Sara Analysis Coding Agent Index source leaderboard table"
        tabIndex={0}
      >
        <table className="w-full min-w-[1050px] text-left text-xs tabular-nums">
          <caption className="sr-only">
            Artificial Analysis Coding Agent Index v2.1, available source configurations.
          </caption>
          <thead className="bg-neutral-50 text-[11px] uppercase tracking-normal text-neutral-600">
            <tr>
              <th scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                Rank
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 font-semibold">
                Agent and configuration
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                Index
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                FrontierCode-AA 2.0
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                Terminal-Bench 4.1
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                SWE-Atlas-QnA-AA
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                Cost / task
              </th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                Time / task
              </th>
              <th scope="col" className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                Tokens / task
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-neutral-700">
            {rows.slice(0, showAllRows ? rows.length : 2).map((row, index) => (
              <tr key={row.id} className="hover:bg-neutral-50/70">
                <td className="px-4 py-3 text-neutral-500">{index + 1}</td>
                <th scope="row" className="px-3 py-3 font-medium text-neutral-900">
                  {onSelectModel && modelIdForRow(row.label) ? (
                    <button
                      type="button"
                      onClick={() => onSelectModel(modelIdForRow(row.label)!)}
                      className="block text-left underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                      aria-label={`Open ${row.label} in Models`}
                    >
                      {row.label}
                    </button>
                  ) : (
                    <span className="block">{row.label}</span>
                  )}
                </th>
                <td className="px-3 py-3 text-right font-semibold text-neutral-900">
                  {percent(row.index, row.scorePrecision)}
                </td>
                <td className="px-3 py-3 text-right">
                  {percent(row.frontierCode, row.scorePrecision)}
                </td>
                <td className="px-3 py-3 text-right">
                  {percent(row.terminalBench, row.scorePrecision)}
                </td>
                <td className="px-3 py-3 text-right">
                  {percent(row.sweAtlas, row.scorePrecision)}
                </td>
                <td className="px-3 py-3 text-right">{dollars(row.costUsd)}</td>
                <td className="px-3 py-3 text-right">{minutes(row.wallTimeSeconds)}</td>
                <td className="px-4 py-3 text-right">{tokens(row.totalTokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={() => setShowAllRows((current) => !current)}
        aria-expanded={showAllRows}
        className="w-full border-t border-transparent px-4 py-3 text-left text-xs text-neutral-700 transition-colors hover:bg-neutral-50 sm:px-5"
      >
        {showAllRows ? "Show fewer results" : `View all ${rows.length} results`}
      </button>
    </section>
  );
};
