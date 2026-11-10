import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

export interface RoadmapHeaderNodeData extends Record<string, unknown> {
  title: string;
  subtitle?: string;
  totalChapters?: number;
  completedCount?: number;
}

export const RoadmapHeaderNode = memo(({ data }: NodeProps & { data: RoadmapHeaderNodeData }) => {
  const { title, subtitle, totalChapters, completedCount } = data;

  return (
    <div className="w-[420px] flex flex-col items-center text-center select-none py-1">
      {/* Top Dotted Stem (Visual entry line) */}
      <div className="w-0 h-5 border-l-2 border-dotted border-neutral-400 mb-2" />

      {/* Main Document Title */}
      <h1 className="text-xl md:text-2xl font-normal text-neutral-900 tracking-tight font-serif leading-snug break-words max-w-[390px]">
        {title}
      </h1>

      <p className="text-xs text-neutral-500 mt-1 max-w-[340px]">
        {subtitle || "Step by step visual roadmap & study guide"}
      </p>

      {typeof totalChapters === "number" && totalChapters > 0 && (
        <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200/60 text-[11px] font-mono text-neutral-800 font-medium">
          <span className="w-2 h-2 rounded-full bg-neutral-900" />
          <span className="text-neutral-900 font-semibold tabular-nums">
            {completedCount ?? 0} of {totalChapters} chapters completed
          </span>
          <span className="text-neutral-400">·</span>
          <span className="text-neutral-600 font-semibold tabular-nums">
            {Math.round(((completedCount ?? 0) / totalChapters) * 100)}%
          </span>
        </div>
      )}

      {/* Bottom Handle to connect to first milestone */}
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!w-1 !h-1 !bg-transparent !border-none"
      />
    </div>
  );
});

RoadmapHeaderNode.displayName = "RoadmapHeaderNode";
