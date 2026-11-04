import React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  FRONTEND_CONTINUE_LEARNING,
  FRONTEND_MARKERS,
  FRONTEND_RELATED_ROADMAPS,
  FRONTEND_SECTIONS,
  type FrontendRoadmapGroup,
  type FrontendRoadmapLink,
  type FrontendRoadmapNode,
  type FrontendRoadmapSection,
  type FrontendRoadmapStage,
  type FrontendRoadmapStatus,
} from "./frontendRoadmapData";

export interface FrontendRoadmapPageProps {
  onBack?: () => void;
  onSelectRoadmap?: (roadmapId: string) => void;
}

const getSectionTitle = (section: FrontendRoadmapSection): string =>
  section.title ??
  section.id.replaceAll("-", " ").replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());

const StatusDot: React.FC<{
  status?: FrontendRoadmapStatus;
  variant: "light" | "dark";
}> = ({ status, variant }) => {
  if (!status) return null;

  if (status === "optional") {
    return (
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 shrink-0 rounded-full border border-dashed border-slate-500 bg-transparent"
      />
    );
  }

  if (status === "personal") {
    return (
      <span
        aria-hidden="true"
        className={["h-2 w-2 shrink-0", variant === "dark" ? "bg-white" : "bg-[#0F172A]"].join(" ")}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={[
        "h-2 w-2 shrink-0 border bg-transparent",
        variant === "dark" ? "border-white" : "border-[#0F172A]",
      ].join(" ")}
    />
  );
};

const StatusText: React.FC<{ status?: FrontendRoadmapStatus }> = ({ status }) => {
  if (!status) return null;

  const labels: Record<FrontendRoadmapStatus, string> = {
    personal: "Recommended",
    alternative: "Alternative",
    optional: "Flexible order",
  };

  return <span className="sr-only">{labels[status]}: </span>;
};

const NodeTile: React.FC<{
  node: FrontendRoadmapNode;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ node, onSelectRoadmap }) => {
  const className = [
    "inline-flex min-h-11 w-full min-w-0 max-w-full items-center gap-3 rounded-md border px-3.5 py-2.5 text-left text-[13px] font-medium leading-snug",
    node.status === "optional"
      ? "border-slate-200 bg-slate-50 text-slate-600"
      : "border-slate-200 bg-white text-slate-800",
    node.roadmapId
      ? "group cursor-pointer transition-colors duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
      : "",
  ].join(" ");

  const content = (
    <>
      <StatusDot status={node.status} variant="light" />
      <StatusText status={node.status} />
      <span className="min-w-0 flex-1">{node.title}</span>
      {node.roadmapId ? (
        <ArrowRight
          size={13}
          className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700"
        />
      ) : null}
    </>
  );

  if (node.roadmapId) {
    return (
      <button type="button" onClick={() => onSelectRoadmap(node.roadmapId!)} className={className}>
        {content}
      </button>
    );
  }

  return <span className={className}>{content}</span>;
};

const BranchGroup: React.FC<{
  group: FrontendRoadmapGroup;
  side: "left" | "right";
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ group, side, onSelectRoadmap }) => (
  <div className={side === "left" ? "w-full md:text-right" : "w-full"}>
    {group.parent ? (
      <div
        className={[
          "mb-2 flex items-center gap-2",
          side === "left" ? "md:flex-row-reverse" : "",
        ].join(" ")}
      >
        <span className="hidden h-px w-5 shrink-0 bg-slate-400 md:block" />
        <span
          className={[
            "inline-flex min-h-11 w-full min-w-0 max-w-full items-center gap-3 rounded-md border px-3.5 py-2.5 text-left text-[13px] font-semibold leading-snug",
            group.parent.status === "optional"
              ? "border-slate-200 bg-slate-50 text-slate-600"
              : "border-slate-300 bg-slate-50 text-slate-900",
          ].join(" ")}
        >
          <StatusDot status={group.parent.status} variant="light" />
          <StatusText status={group.parent.status} />
          {group.parent.title}
        </span>
      </div>
    ) : null}

    {group.items.length > 0 ? (
      <ul className="flex flex-col gap-2">
        {group.items.map((item) => (
          <li
            key={item.id}
            className={[
              "flex items-center gap-2",
              side === "left" ? "md:flex-row-reverse" : "",
            ].join(" ")}
          >
            <span className="hidden h-px w-5 shrink-0 bg-slate-400 md:block" />
            <NodeTile node={item} onSelectRoadmap={onSelectRoadmap} />
          </li>
        ))}
      </ul>
    ) : null}
  </div>
);

const BranchColumn: React.FC<{
  groups?: FrontendRoadmapGroup[];
  side: "left" | "right";
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ groups, side, onSelectRoadmap }) => {
  if (!groups?.length) return null;

  return (
    <div
      className={[
        "relative flex flex-col gap-5",
        side === "left" ? "md:items-end" : "md:items-start",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "pointer-events-none absolute top-[18px] bottom-[18px] hidden w-px bg-slate-400 md:block",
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
  stage: FrontendRoadmapStage;
  stepNumber: number;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ stage, stepNumber, onSelectRoadmap }) => {
  const isFlexible = stage.node.status === "optional";

  return (
    <div className="relative grid gap-4 md:grid-cols-[minmax(0,1fr)_272px_minmax(0,1fr)] md:items-start md:gap-5">
      <div className="order-2 md:order-1">
        <BranchColumn groups={stage.left} side="left" onSelectRoadmap={onSelectRoadmap} />
      </div>

      <div className="relative z-10 order-1 flex justify-center md:order-2">
        <div
          className={[
            "relative w-full max-w-[280px] rounded-md border px-4 py-3.5 text-left text-[13px] font-medium leading-snug tracking-wide",
            isFlexible
              ? "border-dashed border-slate-400 bg-slate-50 text-slate-700"
              : "border-[#0F172A] bg-[#0F172A] text-white shadow-sm shadow-slate-900/10",
          ].join(" ")}
        >
          {stage.left?.length ? (
            <span className="absolute right-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-400 md:block" />
          ) : null}
          {stage.right?.length ? (
            <span className="absolute left-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-400 md:block" />
          ) : null}
          <span className="flex min-w-0 items-center gap-3">
            <span
              className={[
                "shrink-0 border-r pr-3 font-mono text-[10px] tabular-nums",
                isFlexible ? "border-slate-300 text-slate-500" : "border-white/20 text-slate-300",
              ].join(" ")}
            >
              {String(stepNumber).padStart(2, "0")}
            </span>
            <StatusDot status={stage.node.status} variant={isFlexible ? "light" : "dark"} />
            <StatusText status={stage.node.status} />
            <span className="min-w-0 flex-1">{stage.node.title}</span>
          </span>
        </div>
      </div>

      <div className="order-3">
        <BranchColumn groups={stage.right} side="right" onSelectRoadmap={onSelectRoadmap} />
      </div>
    </div>
  );
};

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="relative z-10 mx-auto max-w-2xl border-y border-slate-200 border-l-2 border-l-slate-400 bg-slate-50 px-5 py-3.5 text-center text-[13px] leading-relaxed text-slate-700">
    {children}
  </p>
);

const ProjectIdea: React.FC<{ label: string }> = ({ label }) => (
  <div className="relative z-10 flex justify-center">
    <span className="inline-flex border border-dashed border-slate-400 bg-white px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-700">
      {label}
    </span>
  </div>
);

const SectionHeading: React.FC<{ title: string }> = ({ title }) => (
  <div className="relative z-10 flex items-center gap-4 bg-transparent py-3">
    <span className="h-px flex-1 bg-slate-200" />
    <div className="inline-flex max-w-full items-center gap-2 border border-slate-200 bg-white px-3 py-2">
      <h2 className="text-center font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-700">
        {title}
      </h2>
    </div>
    <span className="h-px flex-1 bg-slate-200" />
  </div>
);

const RoadmapLink: React.FC<{
  link: FrontendRoadmapLink;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ link, onSelectRoadmap }) => (
  <button
    type="button"
    onClick={() => onSelectRoadmap(link.roadmapId)}
    className="inline-flex cursor-pointer items-center gap-1 border-b border-slate-300 pb-0.5 text-[12px] text-slate-700"
  >
    {link.label}
    <ArrowRight size={11} className="shrink-0" />
  </button>
);

const MarkerStack: React.FC<{
  horizontal?: boolean;
  className?: string;
}> = ({ horizontal = false, className }) => (
  <div
    className={[
      horizontal
        ? "flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
        : "flex flex-col items-end gap-1.5",
      className ?? "",
    ].join(" ")}
  >
    {FRONTEND_MARKERS.map((marker) => (
      <div key={marker.status} className="flex items-center gap-2">
        <StatusDot status={marker.status} variant="light" />
        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-500">
          {marker.label}
        </span>
      </div>
    ))}
  </div>
);

export const FrontendRoadmapPage: React.FC<FrontendRoadmapPageProps> = ({
  onBack,
  onSelectRoadmap,
}) => {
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
    <div className="fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain bg-[#FFFFFF] font-sans text-[#0F172A] animate-in fade-in duration-150">
      <div className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-3 backdrop-blur-xs">
        <button
          type="button"
          aria-label="Back to roadmaps"
          onClick={handleBack}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} strokeWidth={2} />
        </button>
        <span className="inline-flex h-8 items-center border border-slate-200 px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
          Role
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col px-6 pb-24 pt-8 sm:pt-10">
        <div className="relative flex items-center justify-center">
          <h1 className="text-center font-serif text-4xl font-normal leading-tight tracking-tight text-[#0F172A] sm:text-[3.5rem]">
            Frontend Roadmap
          </h1>
          <MarkerStack className="absolute right-0 top-1/2 hidden -translate-y-1/2 lg:flex" />
        </div>

        <p className="mx-auto mt-3 max-w-xl text-center text-[13px] leading-relaxed text-slate-600">
          Follow the numbered path; side branches show related topics and choices.
        </p>

        <MarkerStack horizontal className="mt-6 lg:hidden" />

        <nav aria-label="Roadmap phases" className="mt-7 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {FRONTEND_SECTIONS.map((section, index) => (
            <a
              key={section.id}
              href={`#phase-${section.id}`}
              className="group flex min-h-14 items-center gap-3 rounded-md border border-slate-200 bg-white px-3.5 py-2.5 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
            >
              <span className="font-mono text-[10px] tabular-nums text-slate-400">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium text-slate-800">
                  {getSectionTitle(section)}
                </span>
                <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.1em] text-slate-500">
                  {section.stages.length} stages
                </span>
              </span>
              <ArrowRight
                size={13}
                aria-hidden="true"
                className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700"
              />
            </a>
          ))}
        </nav>

        <section aria-label="Frontend roadmap" className="relative mt-10">
          <div className="pointer-events-none absolute bottom-0 left-1/2 top-3 z-0 hidden w-px -translate-x-1/2 bg-slate-400 md:block" />
          <div className="relative space-y-8 md:space-y-10">
            {FRONTEND_SECTIONS.map((section, sectionIndex) => {
              let stepNumber = FRONTEND_SECTIONS.slice(0, sectionIndex).reduce(
                (total, earlierSection) => total + earlierSection.stages.length,
                0
              );

              return (
                <div
                  key={section.id}
                  id={`phase-${section.id}`}
                  className="relative isolate scroll-mt-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-4 md:px-6 md:py-6"
                >
                  <div className="relative space-y-7 md:space-y-8">
                    <SectionHeading title={getSectionTitle(section)} />
                    {section.stages.map((stage) => {
                      stepNumber += 1;
                      return (
                        <div key={stage.id} className="space-y-4 md:space-y-5">
                          <StageRow
                            stage={stage}
                            stepNumber={stepNumber}
                            onSelectRoadmap={handleSelectRoadmap}
                          />
                          {stage.noteAfter ? <Note>{stage.noteAfter}</Note> : null}
                          {stage.projectIdea ? <ProjectIdea label={stage.projectIdea} /> : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-14 border-t border-slate-200 pt-6">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Related Roadmaps
          </h2>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {FRONTEND_RELATED_ROADMAPS.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>

        <section className="mt-16 border-t border-slate-200 pt-8">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Continue Learning with following relevant tracks
          </h2>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            {FRONTEND_CONTINUE_LEARNING.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default FrontendRoadmapPage;
