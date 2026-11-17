import React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  UX_DESIGN_CONTINUE_LEARNING,
  UX_DESIGN_LEGEND,
  UX_DESIGN_RELATED_ROADMAPS,
  UX_DESIGN_STAGES,
  type UxDesignRoadmapBranch,
  type UxDesignRoadmapLink,
  type UxDesignRoadmapNode,
  type UxDesignRoadmapStage,
} from "./uxDesignRoadmapData";

export interface UxDesignPageProps {
  onBack?: () => void;
  onSelectRoadmap?: (roadmapId: string) => void;
}

const BranchTile: React.FC<{ node: UxDesignRoadmapNode }> = ({ node }) => (
  <span className="inline-flex max-w-full items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-[12px] leading-snug text-slate-800 shadow-2xs">
    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border border-slate-900 bg-transparent" />
    <span className="truncate">{node.title}</span>
  </span>
);

const BranchGroup: React.FC<{
  branch: UxDesignRoadmapBranch;
  side: "left" | "right";
}> = ({ branch, side }) => (
  <div className={side === "left" ? "w-full md:text-right" : "w-full"}>
    {branch.node ? (
      <div
        className={[
          "relative z-10 mb-2 flex items-center justify-center gap-2",
          side === "left" ? "md:flex-row-reverse" : "",
        ].join(" ")}
      >
        <span className="hidden h-px w-5 shrink-0 bg-slate-300 md:block" />
        <span className="inline-flex max-w-full items-center gap-2 rounded-md border border-slate-300 bg-slate-50/70 px-3 py-1.5 text-left text-[12px] font-semibold leading-snug text-slate-900 shadow-2xs">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border border-slate-900 bg-transparent" />
          <span>{branch.node.title}</span>
        </span>
      </div>
    ) : null}
    {branch.label ? (
      <p
        className={[
          "relative z-10 mx-auto mb-2 w-fit bg-white text-center font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500",
          side === "left" ? "md:ml-auto md:mr-0 md:text-right" : "md:ml-0 md:mr-auto md:text-left",
        ].join(" ")}
      >
        {branch.label}
      </p>
    ) : null}
    {branch.items.length > 0 ? (
      <ul className="flex flex-col gap-2">
        {branch.items.map((item) => (
          <li
            key={item.id}
            className={[
              "relative z-10 flex items-center justify-center gap-2 md:justify-start",
              side === "left" ? "md:flex-row-reverse" : "",
            ].join(" ")}
          >
            <span className="hidden h-px w-5 shrink-0 bg-slate-300 md:block" />
            <BranchTile node={item} />
          </li>
        ))}
      </ul>
    ) : null}
  </div>
);

const BranchColumn: React.FC<{
  branches?: UxDesignRoadmapBranch[];
  title?: string;
  side: "left" | "right";
}> = ({ branches, title, side }) => {
  if (!branches?.length) return null;

  return (
    <div
      className={[
        "relative flex flex-col items-center gap-5",
        side === "left" ? "md:items-end" : "md:items-start",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "pointer-events-none absolute top-[18px] bottom-[18px] hidden w-px bg-slate-300 md:block",
          side === "left" ? "right-0" : "left-0",
        ].join(" ")}
      />
      {title ? (
        <h3 className="relative z-10 bg-white font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          {title}
        </h3>
      ) : null}
      {branches.map((branch) => (
        <BranchGroup key={branch.id} branch={branch} side={side} />
      ))}
    </div>
  );
};

const StageRow: React.FC<{ stage: UxDesignRoadmapStage }> = ({ stage }) => (
  <div className="roadmap-stage-row relative grid gap-5 md:grid-cols-[minmax(0,1fr)_240px_minmax(0,1fr)] md:items-center">
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 bottom-0 z-0 w-px -translate-x-1/2 bg-slate-300 md:hidden" />
    <div className="order-2 md:order-1">
      <BranchColumn branches={stage.left} title={stage.leftTitle} side="left" />
    </div>

    <div className="relative z-10 order-1 flex justify-center md:order-2">
      <div className="relative w-full max-w-[280px] rounded-xl bg-slate-900 px-5 py-3 text-center text-[13px] font-semibold leading-snug tracking-wide text-white shadow-sm md:w-auto md:min-w-[240px]">
        {stage.left?.length ? (
          <span className="absolute right-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
        ) : null}
        {stage.right?.length ? (
          <span className="absolute left-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
        ) : null}
        <span className="inline-flex items-center justify-center gap-2">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-white" />
          {stage.node.title}
        </span>
      </div>
    </div>

    <div className="order-3">
      <BranchColumn branches={stage.right} title={stage.rightTitle} side="right" />
    </div>
  </div>
);

const Legend: React.FC = () => (
  <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
    {UX_DESIGN_LEGEND.map((entry) => (
      <div key={entry.kind} className="flex items-center gap-2">
        <span
          className={[
            "h-2 w-2 shrink-0 rounded-full",
            entry.kind === "topic" ? "bg-slate-900" : "border border-slate-900 bg-transparent",
          ].join(" ")}
        />
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
          {entry.label}
        </span>
      </div>
    ))}
  </div>
);

const RoadmapLink: React.FC<{
  link: UxDesignRoadmapLink;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ link, onSelectRoadmap }) => (
  <button
    type="button"
    onClick={() => onSelectRoadmap(link.roadmapId)}
    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
  >
    {link.label}
    <ArrowRight size={11} className="shrink-0" />
  </button>
);

export const UxDesignPage: React.FC<UxDesignPageProps> = ({ onBack, onSelectRoadmap }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/roadmap");
    }
  };

  const handleSelectRoadmap = (roadmapId: string) => {
    if (onSelectRoadmap) {
      onSelectRoadmap(roadmapId);
    } else {
      navigate("/roadmap");
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain bg-white font-sans text-slate-900 animate-in fade-in duration-150">
      {/* Top Header Navigation */}
      <div className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-3 backdrop-blur-xs">
        <button
          type="button"
          aria-label="Back to roadmaps"
          onClick={handleBack}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} strokeWidth={2} />
        </button>
        <span className="font-mono text-[12px] font-medium uppercase tracking-wider text-slate-400">
          Role
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col px-6 pb-24 pt-12 sm:pt-[4rem]">
        <div className="flex flex-col items-center justify-center gap-5">
          <h1 className="w-full text-center font-serif text-4xl font-normal leading-tight tracking-tight text-slate-900 sm:text-5xl">
            UX Design Roadmap
          </h1>
          <Legend />
        </div>

        <section className="mt-10 border-t border-slate-200 pt-6">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Related Roadmaps
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {UX_DESIGN_RELATED_ROADMAPS.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>

        <section aria-label="UX Design roadmap" className="relative mt-12">
          <div className="pointer-events-none absolute left-1/2 top-0 hidden h-full w-px -translate-x-1/2 bg-slate-200 md:block" />
          <div className="relative space-y-8 md:space-y-10">
            <div>
              <div className="relative z-10 flex items-center gap-4 bg-white py-2">
                <span className="h-px flex-1 bg-slate-200" />
                <h2 className="text-center font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  User-Centered Design
                </h2>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            </div>
            {UX_DESIGN_STAGES.map((stage) => (
              <StageRow key={stage.id} stage={stage} />
            ))}
          </div>
        </section>

        <section className="mt-16 border-t border-slate-200 pt-8">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Continue Learning with following relevant tracks
          </h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {UX_DESIGN_CONTINUE_LEARNING.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default UxDesignPage;
