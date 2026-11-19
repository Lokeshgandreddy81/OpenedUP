import React from "react";
import { ARTIFICIAL_ANALYSIS_CODING_AGENT_LEADERBOARD } from "../data/aaCodingAgentLeaderboard";

const percent = (score: number, precision: "whole-percent" | undefined) =>
  `${(score * 100).toFixed(precision === "whole-percent" ? 0 : 2)}%`;
const dollars = (cost: number) => (cost < 0.01 ? `$${cost.toFixed(3)}` : `$${cost.toFixed(2)}`);
const minutes = (seconds: number) => `${(seconds / 60).toFixed(1)} min`;
const tokens = (count: number) => `${(count / 1_000_000).toFixed(2)}M`;

export const ArtificialAnalysisCodingAgentLeaderboard: React.FC = () => {
  const rows = [...ARTIFICIAL_ANALYSIS_CODING_AGENT_LEADERBOARD].sort((a, b) => b.index - a.index);

  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 px-4 py-4 sm:px-5">
        <div>
          <h3 className="font-serif text-lg font-normal tracking-tight text-neutral-900">
            Sara Analysis Coding Agent Index v2.1 · Full source leaderboard
          </h3>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-neutral-500">
            All 40 available configurations, ranked by the published index. Source snapshot checked
            November 19, 2026. Scores and task metrics below match the linked published source.
          </p>
        </div>
        <a
          href="https://artificialanalysis.ai/agents/coding-agents"
          target="_blank"
          rel="noreferrer"
          aria-label="Open source coding agent leaderboard"
          className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-200 hover:text-neutral-950"
        >
          Source
        </a>
      </div>

      <div
        className="overflow-x-auto no-scrollbar"
        role="region"
        aria-label="Full Sara Analysis Coding Agent Index source leaderboard table"
        tabIndex={0}
      >
        <table className="w-full min-w-[1050px] text-left text-xs tabular-nums">
          <caption className="sr-only">
            Sara Analysis Coding Agent Index v2.1, all 40 available source configurations.
          </caption>
          <thead className="bg-neutral-50 text-[10px] uppercase tracking-wide text-neutral-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Rank
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">
                Agent and configuration
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Index
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                FrontierCode-AA 2.0
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Terminal-Bench 4.1
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                SWE-Atlas-QnA-AA
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Cost / task
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Time / task
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Tokens / task
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 text-neutral-700">
            {rows.map((row, index) => (
              <tr key={row.id} className="hover:bg-neutral-50/70">
                <td className="px-4 py-3 text-neutral-500">{index + 1}</td>
                <th scope="row" className="px-3 py-3 font-medium text-neutral-900">
                  <span className="block">{row.label}</span>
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
      <p className="border-t border-neutral-100 px-4 py-3 text-[11px] leading-relaxed text-neutral-500 sm:px-5">
        The index is the equal-weight mean of the three benchmark scores. Scores use the precision
        published by Artificial Analysis; cost, wall time, and token usage are the source per-task
        means. Figures can differ from the 25-row Claude Code vs Codex comparison because this table
        covers the complete source leaderboard and includes other agents.
      </p>
    </section>
  );
};
