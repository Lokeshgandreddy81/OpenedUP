import React from "react";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  AI_AGENTS_CONTINUE_LEARNING,
  AI_AGENTS_MARKERS,
  AI_AGENTS_RELATED_ROADMAPS,
  AI_AGENTS_SECTIONS,
  type AiAgentsRoadmapGroup,
  type AiAgentsRoadmapLink,
  type AiAgentsRoadmapNode,
  type AiAgentsRoadmapStage,
  type AiAgentsRoadmapStatus,
} from "./aiAgentsRoadmapData";
import type {
  RoleRoadmapLink,
  RoleRoadmapMarker,
  RoleRoadmapSection,
} from "../roles/roleRoadmapTypes";

export interface SkillRoadmapPageProps {
  title: string;
  sections: RoleRoadmapSection[];
  markers: RoleRoadmapMarker[];
  relatedRoadmaps: RoleRoadmapLink[];
  continueLearning: RoleRoadmapLink[];
  description?: string;
  resources?: Array<{ label: string; badge?: string; url: string }>;
  resourcesTitle?: string;
  onBack?: () => void;
  onSelectRoadmap?: (roadmapId: string) => void;
}

export interface AiAgentsRoadmapPageProps {
  onBack?: () => void;
  onSelectRoadmap?: (roadmapId: string) => void;
}

const StatusDot: React.FC<{
  status?: AiAgentsRoadmapStatus;
  variant: "light" | "dark";
}> = ({ status, variant }) => {
  if (!status) return null;

  if (status === "optional") {
    return <span aria-hidden="true" className="h-2 w-2 shrink-0 bg-slate-400" />;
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

const NodeTile: React.FC<{
  node: AiAgentsRoadmapNode;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ node, onSelectRoadmap }) => {
  const className =
    "inline-flex max-w-full items-center gap-2 border border-slate-300 bg-white px-3 py-2 text-left text-[12px] leading-snug text-slate-700 hover:border-slate-400 transition-colors";

  const content = (
    <>
      <StatusDot status={node.status} variant="light" />
      <span>{node.title}</span>
      {node.roadmapId ? <ArrowRight size={11} className="shrink-0 text-slate-400" /> : null}
    </>
  );

  if (node.roadmapId) {
    return (
      <button
        type="button"
        onClick={() => onSelectRoadmap(node.roadmapId!)}
        className={[className, "cursor-pointer"].join(" ")}
      >
        {content}
      </button>
    );
  }

  return <span className={className}>{content}</span>;
};

const BranchGroup: React.FC<{
  group: AiAgentsRoadmapGroup;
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
        <span className="inline-flex max-w-full items-center gap-2 border border-slate-400 bg-white px-3 py-2 text-left text-[12px] font-semibold leading-snug text-slate-800">
          <StatusDot status={group.parent.status} variant="light" />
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
  groups?: AiAgentsRoadmapGroup[];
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
  stage: AiAgentsRoadmapStage;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ stage, onSelectRoadmap }) => (
  <div className="roadmap-stage-row relative grid gap-5 md:grid-cols-[minmax(0,1fr)_230px_minmax(0,1fr)] md:items-center">
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-0 bottom-0 z-0 w-px -translate-x-1/2 bg-slate-300 md:hidden"
    />
    <div className="order-2 md:order-1">
      <BranchColumn groups={stage.left} side="left" onSelectRoadmap={onSelectRoadmap} />
    </div>

    <div className="relative z-10 order-1 flex justify-center md:order-2">
      <div className="relative w-full max-w-[280px] bg-[#0F172A] px-5 py-3 text-center text-[13px] font-medium leading-snug tracking-wide text-white">
        {stage.left?.length ? (
          <span className="absolute right-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
        ) : null}
        {stage.right?.length ? (
          <span className="absolute left-full top-1/2 hidden h-px w-5 -translate-y-1/2 bg-slate-300 md:block" />
        ) : null}
        <span className="inline-flex items-center justify-center gap-2">
          <StatusDot status={stage.node.status} variant="dark" />
          <span>{stage.node.title}</span>
        </span>
      </div>
    </div>

    <div className="order-3">
      <BranchColumn groups={stage.right} side="right" onSelectRoadmap={onSelectRoadmap} />
    </div>
  </div>
);

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="relative z-10 mx-auto max-w-2xl border-y border-slate-200 bg-white px-4 py-3 text-center text-[13px] leading-relaxed text-slate-600">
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
  <div className="relative z-10 flex items-center gap-4 bg-white py-2">
    <span className="h-px flex-1 bg-slate-200" />
    <h2 className="text-center font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
      {title}
    </h2>
    <span className="h-px flex-1 bg-slate-200" />
  </div>
);

const RoadmapLink: React.FC<{
  link: AiAgentsRoadmapLink;
  onSelectRoadmap: (roadmapId: string) => void;
}> = ({ link, onSelectRoadmap }) => (
  <button
    type="button"
    onClick={() => onSelectRoadmap(link.roadmapId)}
    className="inline-flex cursor-pointer items-center gap-1 border-b border-slate-300 pb-0.5 text-[12px] text-slate-700 hover:border-slate-500 transition-colors"
  >
    {link.label}
    <ArrowRight size={11} className="shrink-0" />
  </button>
);

const MarkerStack: React.FC<{
  markers: RoleRoadmapMarker[];
  horizontal?: boolean;
  className?: string;
}> = ({ markers, horizontal = false, className }) => (
  <div
    className={[
      horizontal
        ? "flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
        : "flex flex-col items-end gap-1.5",
      className ?? "",
    ].join(" ")}
  >
    {markers.map((marker) => (
      <div key={marker.status} className="flex items-center gap-2">
        <StatusDot status={marker.status} variant="light" />
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
          {marker.label}
        </span>
      </div>
    ))}
  </div>
);

export const SkillRoadmapPage: React.FC<SkillRoadmapPageProps> = ({
  title,
  sections,
  markers,
  relatedRoadmaps,
  continueLearning,
  description,
  resources,
  resourcesTitle = "Additional Resources",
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
      <div className="sticky top-0 z-50 flex items-center justify-between bg-white/95 px-6 py-3 backdrop-blur-xs">
        <button
          type="button"
          aria-label="Back to roadmaps"
          onClick={handleBack}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} strokeWidth={2} />
        </button>
        <span className="font-mono text-[12px] font-medium uppercase tracking-wider text-slate-400">
          Skill Track
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col px-6 pb-24 pt-12 sm:pt-[4rem]">
        <div className="flex flex-col items-center justify-center gap-5">
          <h1 className="w-full text-center font-serif text-4xl font-normal leading-tight tracking-tight text-[#0F172A] sm:text-5xl">
            {title}
          </h1>
          {description ? (
            <p className="max-w-xl text-center text-[13px] text-slate-500">{description}</p>
          ) : null}
          <MarkerStack markers={markers} horizontal className="w-full" />
        </div>

        <section className="mt-10 border-t border-slate-200 pt-6">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Related Roadmaps
          </h2>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {relatedRoadmaps.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>

        {resources?.length ? (
          <section className="mt-6 border-t border-slate-200 pt-6">
            <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              {resourcesTitle}
            </h2>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              {resources.map((resource) => (
                <a
                  key={resource.url}
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 border-b border-slate-300 pb-0.5 text-[12px] text-slate-700 hover:border-slate-500"
                >
                  <span>{resource.label}</span>
                  <ExternalLink size={11} className="shrink-0 text-slate-400" />
                </a>
              ))}
            </div>
          </section>
        ) : null}

        <section aria-label={`${title} roadmap`} className="relative mt-12">
          <div className="pointer-events-none absolute left-1/2 top-0 hidden h-full w-px -translate-x-1/2 bg-slate-200 md:block" />
          <div className="relative space-y-8 md:space-y-10">
            {sections.map((section) => (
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
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            {continueLearning.map((link) => (
              <RoadmapLink key={link.roadmapId} link={link} onSelectRoadmap={handleSelectRoadmap} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export const AiAgentsRoadmapPage: React.FC<AiAgentsRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title="AI Agents Roadmap"
    sections={AI_AGENTS_SECTIONS}
    markers={AI_AGENTS_MARKERS}
    relatedRoadmaps={AI_AGENTS_RELATED_ROADMAPS}
    continueLearning={AI_AGENTS_CONTINUE_LEARNING}
  />
);

export default AiAgentsRoadmapPage;
