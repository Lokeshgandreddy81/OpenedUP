import React, { useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import { RoadmapCanvas } from "./RoadmapCanvas";
import { getCatalogRoadmapChapters } from "../data/catalogRoadmaps";

export interface RoadmapPageRoadmap {
  id: string;
  title: string;
}

interface RoadmapPageProps {
  roadmap: RoadmapPageRoadmap;
  onBack: () => void;
}

export const RoadmapPage: React.FC<RoadmapPageProps> = ({ roadmap, onBack }) => {
  const chapters = useMemo(
    () => getCatalogRoadmapChapters(roadmap.id, roadmap.title),
    [roadmap.id, roadmap.title]
  );

  return (
    <div className="explore-screen fixed inset-0 z-[60] bg-white font-sans text-neutral-900 animate-in fade-in duration-150 flex flex-col">
      {/* Top Navigation Bar with Breadcrumb */}
      <div className="sticky top-0 z-50 flex items-center justify-between px-6 py-2.5 bg-white/95 backdrop-blur-xs select-none border-b border-neutral-100">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to roadmaps"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer border-0"
          >
            <ArrowLeft size={15} strokeWidth={1.8} />
          </button>
          <div className="flex items-center gap-1.5 text-[12px] min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer truncate font-normal border-0 bg-transparent"
            >
              Roadmaps
            </button>
            <span className="text-neutral-300 font-normal">›</span>
            <span className="font-semibold text-neutral-900 truncate">{roadmap.title}</span>
          </div>
        </div>
        <span className="text-[11px] font-mono text-neutral-400 tabular-nums shrink-0">
          Interactive Map
        </span>
      </div>

      {/* Embedded Native RoadmapCanvas with Full Node System */}
      <div className="flex-1 w-full h-[calc(100vh-48px)] overflow-hidden">
        <RoadmapCanvas
          isOpen={true}
          onClose={onBack}
          chapters={chapters}
          docTitle={`${roadmap.title} Roadmap`}
          mode="docked"
          showExploreButton={false}
          onSelectChapter={() => {}}
        />
      </div>
    </div>
  );
};

export default RoadmapPage;
