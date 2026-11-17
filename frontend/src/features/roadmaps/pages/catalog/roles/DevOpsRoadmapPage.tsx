import React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  DEVOPS_CONTINUE_LEARNING,
  DEVOPS_MARKERS,
  DEVOPS_RELATED_ROADMAPS,
  DEVOPS_SECTIONS,
  type DevOpsRoadmapGroup,
  type DevOpsRoadmapLink,
  type DevOpsRoadmapNode,
  type DevOpsRoadmapStage,
  type DevOpsRoadmapStatus,
} from "./devopsRoadmapData";

export interface DevOpsRoadmapPageProps {
  onBack?: () => void;
  onSelectRoadmap?: (roadmapId: string) => void;
}

const StatusDot: React.FC<{
  status?: DevOpsRoadmapStatus;
  variant: "light" | "dark";
}> = ({ status, variant }) => {
  if (!status) return null;

  if (status === "optional") {
    return (
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full border border-dashed border-slate-400 bg-transparent"
      />
    );
  }

  if (status === "personal") {
    return (
      <span
        aria-hidden="true"
        className={[
          "h-2 w-2 shrink-0 rounded-full",
          variant === "dark" ? "bg-white" : "bg-slate-900",
        ].join(" ")}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={[
        "h-2 w-2 shrink-0 rounded-full border bg-transparent",
        variant === "dark" ? "border-white" : "border-slate-900",
      ].join(" ")}
    />
  );
};

const NodeTile: React.FC<{
  node: DevOpsRoadmapNode;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ node, onSelectRoadmap }) => {
  const className =
    "inline-flex max-w-full items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-[12px] leading-snug text-slate-800 transition-colors shadow-2xs hover:border-slate-400 hover:bg-slate-50/60";

  const content = (
    <>
      <StatusDot status={node.status} variant="light" />
      <span className="truncate">{node.title}</span>
      {node.roadmapId ? (
        <ArrowRight
          size={11}
          className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700"
        />
      ) : null}
    </>
  );

  if (node.roadmapId) {
    return (
      <button
        type="button"
        onClick={() => onSelectRoadmap(node.roadmapId!)}
        className={[className, "cursor-pointer group"].join(" ")}
      >
        {content}
      </button>
    );
  }

  return <span className={className}>{content}</span>;
};

const BranchGroup: React.FC<{
  group: DevOpsRoadmapGroup;
  side: "left" | "right";
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ group, side, onSelectRoadmap }) => (
  <div className={side === "left" ? "w-full md:text-right" : "w-full"}>
    {group.parent ? (
      <div
        className={[
          "relative z-10 mb-2 flex items-center justify-center gap-2 md:justify-start",
          side === "left" ? "md:flex-row-reverse" : "",
        ].join(" ")}
      >
        <span className="hidden h-px w-5 shrink-0 bg-slate-300 md:block" />
        {group.parent.roadmapId ? (
          <button
            type="button"
            onClick={() => onSelectRoadmap(group.parent!.roadmapId!)}
            className="inline-flex max-w-full items-center gap-2 rounded-md border border-slate-300 bg-slate-50/70 px-3 py-1.5 text-left text-[12px] font-semibold leading-snug text-slate-900 shadow-2xs cursor-pointer hover:border-slate-400 transition-colors"
          >
            <StatusDot status={group.parent.status} variant="light" />
            <span>{group.parent.title}</span>
            <ArrowRight size={11} className="shrink-0 text-slate-500" />
          </button>
        ) : (
          <span className="inline-flex max-w-full items-center gap-2 rounded-md border border-slate-300 bg-slate-50/70 px-3 py-1.5 text-left text-[12px] font-semibold leading-snug text-slate-900 shadow-2xs">
            <StatusDot status={group.parent.status} variant="light" />
            <span>{group.parent.title}</span>
          </span>
        )}
      </div>
    ) : null}

    {group.items.length > 0 ? (
      <ul className="flex flex-col gap-2">
        {group.items.map((item) => (
          <li
            key={item.id}
            className={[
              "relative z-10 flex items-center justify-center gap-2 md:justify-start",
              side === "left" ? "md:flex-row-reverse" : "",
            ].join(" ")}
          >
            <span className="hidden h-px w-5 shrink-0 bg-slate-300 md:block" />
            <NodeTile node={item} onSelectRoadmap={onSelectRoadmap} />
          </li>
        ))}
      </ul>
    ) : null}
  </div>
);

const BranchColumn: React.FC<{
  groups?: DevOpsRoadmapGroup[];
  side: "left" | "right";
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ groups, side, onSelectRoadmap }) => {
  if (!groups?.length) return null;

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
      {groups.map((group) => (
        <BranchGroup key={group.id} group={group} side={side} onSelectRoadmap={onSelectRoadmap} />
      ))}
    </div>
  );
};

const StageRow: React.FC<{
  stage: DevOpsRoadmapStage;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ stage, onSelectRoadmap }) => {
  const spineContent = (
    <>
      <StatusDot status={stage.node.status} variant="dark" />
      <span>{stage.node.title}</span>
      {stage.node.roadmapId ? <ArrowRight size={12} className="shrink-0 text-white/80" /> : null}
    </>
  );

  return (
    <div className="roadmap-stage-row relative grid gap-5 md:grid-cols-[minmax(0,1fr)_240px_minmax(0,1fr)] md:items-center">
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 bottom-0 z-0 w-px -translate-x-1/2 bg-slate-300 md:hidden" />
      <div className="order-2 md:order-1">
        <BranchColumn groups={stage.left} side="left" onSelectRoadmap={onSelectRoadmap} />
      </div>

      <div className="relative z-10 order-1 flex justify-center md:order-2">
        {stage.node.roadmapId ? (
          <button
            type="button"
            onClick={() => onSelectRoadmap(stage.node.roadmapId!)}
            className="relative w-full max-w-[280px] rounded-xl bg-slate-900 px-5 py-3 text-center text-[13px] font-semibold leading-snug tracking-wide text-white shadow-sm cursor-pointer hover:bg-slate-800 transition-colors"
          >
            {stage.left?.length ? (
              <span className="absolute right-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
            ) : null}
            {stage.right?.length ? (
              <span className="absolute left-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
            ) : null}
            <span className="inline-flex items-center justify-center gap-2">{spineContent}</span>
          </button>
        ) : (
          <div className="relative w-full max-w-[280px] rounded-xl bg-slate-900 px-5 py-3 text-center text-[13px] font-semibold leading-snug tracking-wide text-white shadow-sm">
            {stage.left?.length ? (
              <span className="absolute right-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
            ) : null}
            {stage.right?.length ? (
              <span className="absolute left-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
            ) : null}
            <span className="inline-flex items-center justify-center gap-2">{spineContent}</span>
          </div>
        )}
      </div>

      <div className="order-3">
        <BranchColumn groups={stage.right} side="right" onSelectRoadmap={onSelectRoadmap} />
      </div>
    </div>
  );
};

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="relative z-10 mx-auto max-w-2xl rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 text-center text-[12.5px] leading-relaxed text-slate-600">
    {children}
  </p>
);

const ProjectIdea: React.FC<{ label: string }> = ({ label }) => (
  <div className="relative z-10 flex justify-center">
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 bg-white px-3.5 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-700 shadow-2xs">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      {label}
    </span>
  </div>
);

const SectionHeading: React.FC<{ title: string }> = ({ title }) => (
  <div className="relative z-10 flex items-center gap-4 bg-white py-2">
    <span className="h-px flex-1 bg-slate-200" />
    <h2 className="text-center font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
      {title}
    </h2>
    <span className="h-px flex-1 bg-slate-200" />
  </div>
);

const RoadmapLink: React.FC<{
  link: DevOpsRoadmapLink;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ link, onSelectRoadmap }) => (
  <button
    type="button"
    onClick={() => onSelectRoadmap(link.roadmapId)}
    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50"
  >
    <span>{link.label}</span>
    <ArrowRight size={11} className="shrink-0 text-slate-400" />
  </button>
);

const MarkerStack: React.FC<{
  horizontal?: boolean;
  className?: string;
}> = ({ horizontal = false, className }) => (
  <div
    className={[
      "rounded-lg border border-slate-200 bg-white p-3 shadow-2xs",
      horizontal ? "flex flex-wrap items-center gap-4" : "flex flex-col gap-2",
      className,
    ].join(" ")}
  >
    {DEVOPS_MARKERS.map((marker) => (
      <div key={marker.status} className="flex items-center gap-2 text-[11px] text-slate-600">
        <StatusDot status={marker.status} variant="light" />
        <span>{marker.label}</span>
      </div>
    ))}
  </div>
);

export const DevOpsRoadmapPage: React.FC<DevOpsRoadmapPageProps> = ({
  onBack,
  onSelectRoadmap: onSelectRoadmapProp,
}) => {
  const navigate = useNavigate();

  const handleSelectRoadmap = (roadmapId: string) => {
    if (onSelectRoadmapProp) {
      onSelectRoadmapProp(roadmapId);
    } else {
      navigate(`/roadmap?roadmap=${roadmapId}`);
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/roadmap");
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain bg-white font-sans text-slate-900 animate-in fade-in duration-150">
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
            DevOps Roadmap
          </h1>
          <MarkerStack horizontal className="w-full" />
        </div>


        <section className="mt-10 border-t border-slate-200 pt-6">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Related Roadmaps
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {DEVOPS_RELATED_ROADMAPS.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>

        <section aria-label="DevOps roadmap" className="relative mt-12">
          <div className="pointer-events-none absolute left-1/2 top-0 hidden h-full w-px -translate-x-1/2 bg-slate-200 md:block" />
          <div className="relative space-y-8 md:space-y-10">
            {DEVOPS_SECTIONS.map((section) => (
              <div key={section.id} className="space-y-8 md:space-y-10">
                {section.title ? <SectionHeading title={section.title} /> : null}
                {section.stages.map((stage) => (
                  <div key={stage.id} className="space-y-5">
                    <StageRow stage={stage} onSelectRoadmap={handleSelectRoadmap} />
                    {stage.noteAfter ? <Note>{stage.noteAfter}</Note> : null}
                    {stage.projectIdea ? <ProjectIdea label={stage.projectIdea} /> : null}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16 border-t border-slate-200 pt-8">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Continue Learning with following relevant tracks
          </h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {DEVOPS_CONTINUE_LEARNING.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default DevOpsRoadmapPage;