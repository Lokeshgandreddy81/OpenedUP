import React, { useState, useMemo } from "react";
import type {
  ComparisonTablePayload,
  ComparisonTableColumn,
  ComparisonTableRow,
} from "@charan-interiors/contracts";

interface EducationalTableRendererProps {
  data: ComparisonTablePayload;
}

function renderTableCell(value: string): React.ReactNode {
  if (!value) return "—";
  if (/<br\s*\/?>/i.test(value)) {
    const parts = value.split(/<br\s*\/?>/i);
    return parts.map((part, idx) => (
      <React.Fragment key={idx}>
        {idx > 0 && <br />}
        {part.trim()}
      </React.Fragment>
    ));
  }
  return value;
}

export const EducationalTableRenderer: React.FC<EducationalTableRendererProps> = ({ data }) => {
  const {
    title = "Technical Comparison Matrix",
    columns: rawColumns = [],
    rows: rawRows = [],
    takeaway,
  } = data;

  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  // Resilient normalization of columns
  const columns = useMemo<ComparisonTableColumn[]>(() => {
    return rawColumns.map((col, idx) => {
      const raw = col as unknown;
      if (typeof raw === "string") {
        return {
          key: raw.toLowerCase().replace(/[^a-z0-9]/g, "_") || `col_${idx}`,
          header: raw,
          isPrimary: idx === 1,
        };
      }
      return {
        key: col.key || `col_${idx}`,
        header: col.header || col.key || `Col ${idx + 1}`,
        isPrimary: Boolean(col.isPrimary),
      };
    });
  }, [rawColumns]);

  // Resilient normalization of rows
  const rows = useMemo<ComparisonTableRow[]>(() => {
    return rawRows.map((row, rowIdx) => {
      if (Array.isArray(row)) {
        const criterion = String(row[0] ?? `Feature ${rowIdx + 1}`);
        const rowObj: ComparisonTableRow = { criterion };
        columns.forEach((col, cIdx) => {
          rowObj[col.key] = row[cIdx] !== undefined ? String(row[cIdx]) : "";
        });
        return rowObj;
      }
      if (typeof row === "object" && row !== null) {
        const raw = row as Record<string, unknown>;
        const criterion = String(
          raw.criterion || raw.feature || raw.metric || raw.name || `Feature ${rowIdx + 1}`
        );
        const rowObj: ComparisonTableRow = { ...row, criterion };
        return rowObj;
      }
      return { criterion: String(row) };
    });
  }, [rawRows, columns]);

  return (
    <div className="w-full my-3.5 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-sky-50/40 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
      {/* Subtle toolbar */}
      <div className="flex items-center justify-between min-h-[2.5rem] px-3.5 py-1.5 border-b border-neutral-200 bg-gradient-to-r from-sky-50 via-white to-violet-50">
        <span className="text-[11px] font-medium text-neutral-700 normal-case tracking-tight">
          {title ? title.toLowerCase() : "comparison table"}
        </span>

        <div className="flex items-center gap-0.5 rounded-lg bg-neutral-200/50 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer border-0 ${
              viewMode === "table"
                ? "bg-white text-neutral-900 shadow-2xs"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            table
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer border-0 ${
              viewMode === "cards"
                ? "bg-white text-neutral-900 shadow-2xs"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            cards
          </button>
        </div>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {viewMode === "table" ? (
          /* Responsive Table Surface */
          <div className="rounded-xl border border-slate-100 bg-white p-2.5 shadow-2xs overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100 text-[10.5px] font-medium text-neutral-400">
                  <th className="py-2.5 px-3.5 font-semibold uppercase tracking-wider text-[10px] min-w-[8rem]">
                    criterion
                  </th>
                  {columns.map((col: ComparisonTableColumn) => (
                    <th
                      key={col.key}
                      className={`py-2.5 px-3.5 font-semibold text-neutral-800 min-w-[10rem] ${
                        col.isPrimary ? "bg-neutral-50/70" : ""
                      }`}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50 text-[11.5px] text-neutral-700">
                {rows.map((row: ComparisonTableRow, idx: number) => (
                  <tr key={idx} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="py-2.5 px-3.5 font-semibold text-neutral-900 bg-neutral-50/40 min-w-[8rem] whitespace-nowrap">
                      {row.criterion}
                    </td>
                    {columns.map((col: ComparisonTableColumn) => {
                      const val = String(row[col.key] ?? row[col.header] ?? "");
                      return (
                        <td
                          key={col.key}
                          className={`py-2.5 px-3.5 min-w-[10rem] leading-relaxed ${
                            col.isPrimary ? "bg-neutral-50/20 font-medium text-neutral-900" : ""
                          }`}
                        >
                          {renderTableCell(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Cards View */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {columns.map((col: ComparisonTableColumn) => (
              <div
                key={col.key}
                className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs"
              >
                <div className="border-b border-neutral-100 pb-2 mb-2">
                  <span className="text-[12px] font-bold text-neutral-900">{col.header}</span>
                </div>
                <div className="space-y-2 text-[11.5px]">
                  {rows.map((row: ComparisonTableRow, idx: number) => (
                    <div key={idx} className="flex flex-col">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-neutral-400">
                        {row.criterion}
                      </span>
                      <span className="font-normal text-neutral-800 mt-0.5 leading-relaxed">
                        {renderTableCell(String(row[col.key] ?? row[col.header] ?? ""))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Takeaway Surface */}
        {takeaway && (
          <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs text-[11.5px] text-neutral-600 leading-relaxed">
            <span className="font-semibold text-neutral-800 block mb-0.5">Takeaway:</span>
            <span>{takeaway}</span>
          </div>
        )}
      </div>
    </div>
  );
};
