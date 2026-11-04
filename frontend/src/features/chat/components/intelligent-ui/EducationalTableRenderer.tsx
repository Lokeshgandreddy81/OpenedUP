import React, { useState, useMemo } from "react";
import type {
  ComparisonTablePayload,
  ComparisonTableColumn,
  ComparisonTableRow,
} from "@charan-interiors/contracts";

interface EducationalTableRendererProps {
  data: ComparisonTablePayload;
}

const COLUMN_ACCENTS = [
  "text-sky-700",
  "text-emerald-700",
  "text-amber-700",
  "text-violet-700",
  "text-rose-700",
];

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
    <section className="@container my-5 w-full space-y-4 text-slate-800">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 className="text-sm font-semibold tracking-tight text-slate-900">
          {typeof title === "string" && title.trim() ? title : "Comparison table"}
        </h3>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`px-0 py-1 text-xs font-semibold transition-colors cursor-pointer border-0 bg-transparent ${
              viewMode === "table" ? "text-sky-700" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`px-0 py-1 text-xs font-semibold transition-colors cursor-pointer border-0 bg-transparent ${
              viewMode === "cards" ? "text-sky-700" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Cards
          </button>
        </div>
      </header>

      {viewMode === "table" ? (
        <>
          <div className="hidden overflow-x-auto @sm:block">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <thead>
                <tr className="text-xs font-semibold text-slate-500">
                  <th className="w-[22%] pb-2.5 pr-4 font-semibold uppercase tracking-wide text-[10px]">
                    Criterion
                  </th>
                  {columns.map((col: ComparisonTableColumn, index) => (
                    <th key={col.key} className="px-3 pb-2.5 font-semibold text-slate-700">
                      <span className={COLUMN_ACCENTS[index % COLUMN_ACCENTS.length]}>
                        {col.header}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-[13px] text-slate-700">
                {rows.map((row: ComparisonTableRow, idx: number) => (
                  <tr key={idx} className="align-top">
                    <th scope="row" className="py-2.5 pr-4 text-left font-semibold text-slate-900">
                      {row.criterion}
                    </th>
                    {columns.map((col: ComparisonTableColumn) => {
                      const val = String(row[col.key] ?? row[col.header] ?? "");
                      return (
                        <td
                          key={col.key}
                          className={`px-3 py-2.5 leading-relaxed ${col.isPrimary ? "font-medium text-slate-900" : ""}`}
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
          <div className="@max-sm:block @sm:hidden space-y-5">
            {rows.map((row: ComparisonTableRow, rowIndex) => (
              <section key={rowIndex} aria-label={String(row.criterion)}>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {row.criterion}
                </h4>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {columns.map((col: ComparisonTableColumn, columnIndex) => (
                    <div key={col.key}>
                      <dt
                        className={`text-[11px] font-semibold ${COLUMN_ACCENTS[columnIndex % COLUMN_ACCENTS.length]}`}
                      >
                        {col.header}
                      </dt>
                      <dd className="mt-0.5 text-[13px] leading-relaxed text-slate-700">
                        {renderTableCell(String(row[col.key] ?? row[col.header] ?? ""))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-7 md:grid-cols-2 xl:grid-cols-3">
          {columns.map((col: ComparisonTableColumn, index) => (
            <section key={col.key} className="min-w-0">
              <h4
                className={`mb-3 text-sm font-semibold ${COLUMN_ACCENTS[index % COLUMN_ACCENTS.length]}`}
              >
                {col.header}
              </h4>
              <dl className="space-y-4">
                {rows.map((row: ComparisonTableRow, idx: number) => (
                  <div key={idx}>
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      {row.criterion}
                    </dt>
                    <dd className="mt-1 text-[13px] leading-relaxed text-slate-700">
                      {renderTableCell(String(row[col.key] ?? row[col.header] ?? ""))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}

      {takeaway && (
        <p className="text-[13px] leading-relaxed text-slate-700">
          <span className="mr-2 font-semibold text-amber-700">Key takeaway</span>
          {takeaway}
        </p>
      )}
    </section>
  );
};
