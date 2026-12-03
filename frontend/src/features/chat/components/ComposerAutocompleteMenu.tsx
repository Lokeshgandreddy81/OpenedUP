import React, { useEffect, useRef } from "react";
import {
  BarChart3,
  Bookmark,
  Boxes,
  CalendarClock,
  Download,
  FileText,
  Ghost,
  GitBranch,
  Layers,
  ListChecks,
  Minimize2,
  MoveRight,
  Paperclip,
  Plug,
  Puzzle,
  Route,
  Search,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Trash2,
} from "lucide-react";
import type {
  ComposerMentionCategory,
  ComposerMentionItem,
  ComposerSlashCommand,
  ComposerSlashCommandId,
  ComposerTriggerKind,
} from "./composerAutocomplete";

export interface ComposerAutocompleteMenuProps {
  id: string;
  kind: ComposerTriggerKind;
  query: string;
  commands: readonly ComposerSlashCommand[];
  mentions: readonly ComposerMentionItem[];
  activeIndex: number;
  placement: "up" | "down";
  onHoverIndex: (index: number) => void;
  onSelectCommand: (command: ComposerSlashCommand) => void;
  onSelectMention: (item: ComposerMentionItem) => void;
}

const MENTION_CATEGORY_LABELS: Record<ComposerMentionCategory, string> = {
  file: "File",
  skill: "Skill",
  project: "Project",
  artifact: "Artifact",
  action: "Action",
};

function renderSlashIcon(commandId: ComposerSlashCommandId, disabled?: boolean) {
  const className = `shrink-0 ${disabled ? "text-neutral-400" : "text-neutral-500"}`;
  const props = { size: 15, strokeWidth: 1.75, className, "aria-hidden": true as const };

  switch (commandId) {
    case "new":
      return <SquarePen {...props} />;
    case "temp":
      return <Ghost {...props} />;
    case "compact":
      return <Minimize2 {...props} />;
    case "auto":
      return <Route {...props} />;
    case "swarm":
      return <GitBranch {...props} />;
    case "direct":
      return <MoveRight {...props} />;
    case "files":
      return <Paperclip {...props} />;
    case "skills":
      return <Puzzle {...props} />;
    case "projects":
      return <Layers {...props} />;
    case "providers":
      return <Boxes {...props} />;
    case "plugins":
      return <Plug {...props} />;
    case "benchmarks":
      return <BarChart3 {...props} />;
    case "export":
      return <Download {...props} />;
    case "find":
      return <Search {...props} />;
    case "instructions":
      return <SlidersHorizontal {...props} />;
    case "plan":
      return <ListChecks {...props} />;
    case "schedule":
      return <CalendarClock {...props} />;
    case "clear":
      return <Trash2 {...props} />;
  }
}

function renderMentionIcon(item: ComposerMentionItem) {
  const props = {
    size: 15,
    strokeWidth: 1.75,
    className: "shrink-0 text-neutral-500",
    "aria-hidden": true as const,
  };

  switch (item.category) {
    case "file":
      return <FileText {...props} />;
    case "skill":
      return <Puzzle {...props} />;
    case "project":
      return <Layers {...props} />;
    case "artifact":
      return <Bookmark {...props} />;
    case "action":
      return item.action === "attach_file" ? (
        <Paperclip {...props} />
      ) : (
        <Sparkles {...props} />
      );
  }
}

export const ComposerAutocompleteMenu: React.FC<ComposerAutocompleteMenuProps> = ({
  id,
  kind,
  query,
  commands,
  mentions,
  activeIndex,
  placement,
  onHoverIndex,
  onSelectCommand,
  onSelectMention,
}) => {
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const itemCount = kind === "slash" ? commands.length : mentions.length;

  useEffect(() => {
    if (itemCount === 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, itemCount, kind]);

  return (
    <div
      data-testid="composer-autocomplete-menu"
      data-query={query}
      className={`absolute left-0 right-0 z-50 max-w-md rounded-2xl bg-white border-0 shadow-2xl ring-1 ring-black/5 p-1.5 text-[12px] select-none max-md:left-0 max-md:right-0 max-md:max-w-none ${
        placement === "up" ? "bottom-full mb-2" : "top-full mt-2"
      }`}
    >
      <div className="px-2.5 pt-1 pb-1.5 text-[11px] font-medium text-neutral-400 border-b border-neutral-100 mb-1 flex items-center justify-between">
        <span>{kind === "slash" ? "Commands" : "Add context"}</span>
        <span className="hidden sm:inline">↑↓ navigate · ↵ select · esc</span>
      </div>

      <div
        role="listbox"
        id={id}
        aria-label={kind === "slash" ? "Slash commands" : "Context mentions"}
        className="max-h-[min(260px,42dvh)] overflow-y-auto cool-scrollbar space-y-0.5"
      >
        {itemCount === 0 ? (
          <div className="px-2.5 py-2 text-[12px] text-neutral-500">
            {kind === "slash" ? "No matching commands" : "No matching context"}
          </div>
        ) : kind === "slash" ? (
          commands.map((command, index) => {
            const isActive = index === activeIndex;
            const isDisabled = Boolean(command.disabled);
            const subtitle =
              isDisabled && command.disabledReason
                ? command.disabledReason
                : command.description;

            return (
              <button
                key={command.id}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                id={`${id}-option-${index}`}
                type="button"
                role="option"
                aria-selected={isActive}
                aria-disabled={isDisabled || undefined}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => onHoverIndex(index)}
                onClick={() => {
                  if (!isDisabled) {
                    onSelectCommand(command);
                  }
                }}
                className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 transition-colors border-0 focus-visible:outline-none ${
                  isDisabled
                    ? isActive
                      ? "bg-neutral-50 text-neutral-400 cursor-not-allowed"
                      : "text-neutral-400 cursor-not-allowed"
                    : isActive
                      ? "bg-neutral-100 text-neutral-900 cursor-pointer"
                      : "text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {renderSlashIcon(command.id, isDisabled)}
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-[12px] font-medium ${
                        isDisabled ? "text-neutral-400" : "text-neutral-900"
                      }`}
                    >
                      {command.label}
                    </div>
                    <div
                      className={`truncate text-[11px] ${
                        isDisabled ? "text-neutral-400" : "text-neutral-500"
                      }`}
                    >
                      {subtitle}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                    isActive
                      ? "bg-white text-neutral-600 ring-1 ring-neutral-200/80"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {command.command}
                </span>
              </button>
            );
          })
        ) : (
          mentions.map((item, index) => {
            const isActive = index === activeIndex;

            return (
              <button
                key={item.id}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                id={`${id}-option-${index}`}
                type="button"
                role="option"
                aria-selected={isActive}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => onHoverIndex(index)}
                onClick={() => onSelectMention(item)}
                className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 transition-colors border-0 cursor-pointer focus-visible:outline-none ${
                  isActive
                    ? "bg-neutral-100 text-neutral-900"
                    : "text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {renderMentionIcon(item)}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-neutral-900">
                      {item.label}
                    </div>
                    {item.subtitle && (
                      <div className="truncate text-[11px] text-neutral-500">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    isActive
                      ? "bg-white text-neutral-600 ring-1 ring-neutral-200/80"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {MENTION_CATEGORY_LABELS[item.category]}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
