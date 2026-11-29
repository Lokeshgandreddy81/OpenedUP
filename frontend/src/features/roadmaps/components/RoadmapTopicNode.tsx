import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Check } from "lucide-react";
import type {
  NodeDifficulty,
  NodeImportance,
  NodeStatus,
  RoadmapSubTopic,
} from "../services/roadmapEngine";

export interface RoadmapTopicNodeData extends Record<string, unknown> {
  nodeId: string;
  row: number;
  chapterNumber?: number;
  title: string;
  cleanTitle: string;
  summary?: string;
  startPage?: number;
  endPage?: number;
  estimatedMinutes?: number;
  importance?: NodeImportance;
  difficulty?: NodeDifficulty;
  status: NodeStatus;
  subTopics?: RoadmapSubTopic[];
  isSelected?: boolean;
  isDimmed?: boolean;
  side?: "left" | "right";
  onToggleStatus: (nodeId: string) => void;
  onSelectChapter: (row: number) => void;
}

export const RoadmapTopicNode = memo(({ data }: NodeProps & { data: RoadmapTopicNodeData }) => {
  const {
    nodeId,
    row,
    cleanTitle,
    importance,
    status,
    isSelected,
    isDimmed,
    side = "right",
    startPage = 1,
    onToggleStatus,
    onSelectChapter,
  } = data;

  const imp = (importance ? String(importance) : "").toLowerCase();
  const isRecommended = imp === "recommended" || imp === "essential";
  const isAlternative = imp === "alternative" || imp === "deep dive" || imp === "deep-dive";

  const handleCircleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleStatus(nodeId);
  };

  // Checkmark button with monochrome tokens
  const checkmarkButton = (
    <button
      type="button"
      onClick={handleCircleClick}
      title={`Status: ${status}. Click to cycle.`}
      className="shrink-0 w-[18px] h-[18px] rounded-full flex items-center justify-center transition-transform active:scale-85 cursor-pointer border-0"
    >
      {status === "completed" ? (
        <span className="w-[18px] h-[18px] rounded-full bg-neutral-900 text-white flex items-center justify-center shadow-none">
          <Check size={11} strokeWidth={3} />
        </span>
      ) : status === "in_progress" ? (
        <span className="w-[18px] h-[18px] rounded-full bg-neutral-900 text-white flex items-center justify-center shadow-none animate-pulse">
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
        </span>
      ) : isRecommended || isAlternative ? (
        <span className="w-[18px] h-[18px] rounded-full bg-neutral-900 text-white flex items-center justify-center shadow-none hover:bg-black">
          <Check size={11} strokeWidth={3} />
        </span>
      ) : (
        <span className="w-[18px] h-[18px] rounded-full border-2 border-neutral-300 bg-white hover:border-neutral-900" />
      )}
    </button>
  );

  return (
    <div
      className={`relative group select-none transition-all duration-150 ${
        isDimmed ? "opacity-30" : "opacity-100"
      }`}
    >
      {/* Left Handle (used when side === "right") */}
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!w-1 !h-1 !bg-transparent !border-none"
      />

      {/* Roadmap Topic Capsule */}
      <div
        onClick={() => onSelectChapter(row)}
        title={`p. ${startPage} · Click for topic details`}
        className={`w-[230px] h-[40px] rounded-none px-2.5 flex items-center border transition-all duration-150 cursor-pointer shadow-none hover:-translate-y-0.5 ${
          isSelected
            ? "bg-white text-neutral-900 font-semibold border-neutral-900 ring-1 ring-neutral-900/10"
            : status === "completed"
              ? "bg-neutral-100 text-neutral-500 border-transparent"
              : status === "in_progress"
                ? "bg-neutral-50 text-neutral-900 font-semibold border-neutral-200"
                : "bg-white hover:bg-neutral-50 text-neutral-800 border-neutral-200/80"
        }`}
      >
        {side === "left" ? (
          <>
            {/* Outward checkmark on the left */}
            {checkmarkButton}
            <span
              className={`flex-1 text-center font-semibold text-[12px] truncate px-1.5 ${
                status === "completed" ? "line-through text-neutral-400" : "text-neutral-900"
              }`}
            >
              {cleanTitle}
            </span>
            {/* Spacer so the title is mathematically centered */}
            <span className="w-[18px] shrink-0 pointer-events-none" />
          </>
        ) : (
          <>
            {/* Spacer so the title is mathematically centered */}
            <span className="w-[18px] shrink-0 pointer-events-none" />
            <span
              className={`flex-1 text-center font-semibold text-[12px] truncate px-1.5 ${
                status === "completed" ? "line-through text-neutral-400" : "text-neutral-900"
              }`}
            >
              {cleanTitle}
            </span>
            {/* Outward checkmark on the right */}
            {checkmarkButton}
          </>
        )}
      </div>

      {/* Right Handle (used when side === "left") */}
      <Handle
        id="right"
        type="target"
        position={Position.Right}
        className="!w-1 !h-1 !bg-transparent !border-none"
      />
    </div>
  );
});

RoadmapTopicNode.displayName = "RoadmapTopicNode";
