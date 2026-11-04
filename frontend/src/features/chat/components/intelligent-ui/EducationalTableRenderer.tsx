import React, { useState } from "react";
import type { ComparisonTablePayload, ComparisonTableColumn, ComparisonTableRow } from "@charan-interiors/contracts";
import { Table, CheckCircle } from "lucide-react";

interface EducationalTableRendererProps {
  data: ComparisonTablePayload;
}

export const EducationalTableRenderer: React.FC<EducationalTableRendererProps> = ({ data }) => {
  const {
    title = "Technical Comparison Matrix",
    columns = [],
    rows = [],
    takeaway,
  } = data;

  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  return (
    <div className="my-5 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white shadow-xs">
      {/* Header */}
      <div className="border-b border-neutral-100 bg-neutral-50/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Table size={16} className="text-neutral-700" />
            <h3 className="text-[14px] font-semibold text-neutral-900">{title}</h3>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-neutral-200/70 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              title="Table view"
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer border-0 ${
                viewMode === "table" ? "bg-white text-neutral-900 shadow-2xs" : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              title="Card comparison view"
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer border-0 ${
                viewMode === "cards" ? "bg-white text-neutral-900 shadow-2xs" : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              Cards
            </button>
          </div>
        </div>
      </div>

      <div className="p-5">
        {viewMode === "table" ? (
          /* Responsive Table with Header Stickiness & Clear Borders */
          <div className="overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-[11.5px] font-semibold text-neutral-700">
                  <th className="py-3 px-4 w-1/4">Criterion</th>
                  {columns.map((col: ComparisonTableColumn) => (
                    <th
                      key={col.key}
                      className={`py-3 px-4 font-bold text-neutral-900 ${
                        col.isPrimary ? "bg-neutral-100/70" : ""
                      }`}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-neutral-700 text-[12px]">
                {rows.map((row: ComparisonTableRow, idx: number) => (
                  <tr key={idx} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="py-3 px-4 font-semibold text-neutral-900 bg-neutral-50/40">
                      {row.criterion}
                    </td>
                    {columns.map((col: ComparisonTableColumn) => {
                      const val = String(row[col.key] ?? "");

                      return (
                        <td
                          key={col.key}
                          className={`py-3 px-4 leading-relaxed ${
                            col.isPrimary ? "bg-neutral-50/20 font-medium text-neutral-900" : ""
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Cards View for Mobile or High-Density Reading */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {columns.map((col: ComparisonTableColumn) => (
              <div
                key={col.key}
                className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-4"
              >
                <div className="border-b border-neutral-200 pb-2.5">
                  <span className="text-sm font-bold text-neutral-900">{col.header}</span>
                </div>
                <div className="mt-3 space-y-2.5 text-xs">
                  {rows.map((row: ComparisonTableRow, idx: number) => (
                    <div key={idx} className="flex flex-col">
                      <span className="text-[10.5px] font-semibold uppercase text-neutral-400">
                        {row.criterion}
                      </span>
                      <span className="font-medium text-neutral-800 mt-0.5">
                        {String(row[col.key] ?? "N/A")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Takeaway Summary Banner */}
        {takeaway && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs text-blue-900">
            <CheckCircle size={15} className="text-blue-600 mt-0.5 shrink-0" />
            <div>
              <span className="font-semibold block mb-0.5">Architectural Takeaway:</span>
              <span className="leading-relaxed">{takeaway}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
