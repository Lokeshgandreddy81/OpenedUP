import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

export interface RoadmapCheckpointNodeData extends Record<string, unknown> {
  message: string;
  badge?: string;
  buttonText?: string;
  onAction?: () => void;
}

export const RoadmapCheckpointNode = memo(
  ({ data }: NodeProps & { data: RoadmapCheckpointNodeData }) => {
    const {
      message = "At this point, you have completed the core document fundamentals.",
      badge = "Checkpoint",
      buttonText = "Document Summary",
      onAction,
    } = data;

    return (
      <div className="relative group select-none">
        {/* Top Handle */}
        <Handle
          id="top"
          type="target"
          position={Position.Top}
          className="!w-1 !h-1 !bg-transparent !border-none"
        />

        {/* Checkpoint Callout Card */}
        <div className="w-[280px] p-3.5 bg-transparent border-0 rounded-none shadow-none flex flex-col items-center text-center">
          <div className="inline-flex items-center px-2.5 py-0.5 rounded-none bg-neutral-100 border-0 text-[10.5px] font-mono font-semibold text-neutral-800 uppercase tracking-wider mb-2">
            <span>{badge}</span>
          </div>

          <p className="text-[12px] font-medium text-neutral-700 leading-snug">{message}</p>

          {buttonText && (
            <button
              type="button"
              onClick={onAction}
              className="mt-2.5 px-3.5 py-1.5 rounded-none bg-neutral-900 hover:bg-black border-0 text-[11px] font-medium text-white transition-colors cursor-pointer"
            >
              {buttonText}
            </button>
          )}
        </div>

        {/* Bottom Handle */}
        <Handle
          id="bottom"
          type="source"
          position={Position.Bottom}
          className="!w-1 !h-1 !bg-transparent !border-none"
        />
      </div>
    );
  }
);

RoadmapCheckpointNode.displayName = "RoadmapCheckpointNode";
