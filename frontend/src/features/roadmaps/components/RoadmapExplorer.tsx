import React, { Suspense, useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Search, Star } from "lucide-react";
import { RoadmapPage } from "./RoadmapPage";
import { getRoadmapPageById } from "../pages/catalog/index";
import { RoadmapPageSkeleton } from "../pages/RoadmapPage/LoadingSkeleton";
import { LearningPlanBuilder } from "./LearningPlanBuilder";
import { useChatAuth } from "../../../app/auth/useChatAuth";
import {
  ROADMAP_CATALOG,
  ROADMAP_CATALOG_BY_CATEGORY,
  type RoadmapCatalogEntry,
} from "../data/roadmapCatalog";
import {
  createEmptyLearningPlanSelection,
  loadLearningPlanSelection,
  saveLearningPlanSelection,
  type LearningPlanSelection,
} from "../services/learningPlanSelection";

interface RoadmapExplorerProps {
  onBack: () => void;
  isEmbedded?: boolean;
}

type CatalogRoadmap = RoadmapCatalogEntry;

type CatalogCategory = "all" | "roles" | "skills" | "best-practices";

const ROLE_ROADMAPS = ROADMAP_CATALOG_BY_CATEGORY.role;
const SKILL_ROADMAPS = ROADMAP_CATALOG_BY_CATEGORY.skill;
const BEST_PRACTICE_ROADMAPS = ROADMAP_CATALOG_BY_CATEGORY["best-practice"];
const ALL_ROADMAPS = ROADMAP_CATALOG;

const ROADMAP_GRID_CLASS =
  "mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";

export const RoadmapExplorer: React.FC<RoadmapExplorerProps> = ({ onBack, isEmbedded = false }) => {
  const { user } = useChatAuth();
  const userId = user?.uid;
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CatalogCategory>("all");
  const [planOpen, setPlanOpen] = useState(false);
  const [returnToPlan, setReturnToPlan] = useState(false);
  const [planState, setPlanState] = useState(() => ({
    userId,
    selection: loadLearningPlanSelection(userId),
  }));
  const [selectedRoadmap, setSelectedRoadmap] = useState<CatalogRoadmap | null>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const initialId = params.get("roadmap");
      if (initialId) {
        return ALL_ROADMAPS.find((entry) => entry.id === initialId) ?? null;
      }
    }
    return null;
  });
  const totalRoadmaps = ALL_ROADMAPS.length;
  const planSelection =
    planState.userId === userId ? planState.selection : createEmptyLearningPlanSelection();
  const planSelectionCount =
    (planSelection.primaryRoleId ? 1 : 0) +
    planSelection.skillIds.length +
    planSelection.bestPracticeIds.length;

  useEffect(() => {
    setPlanState({ userId, selection: loadLearningPlanSelection(userId) });
  }, [userId]);

  useEffect(() => {
    if (planState.userId === userId) {
      saveLearningPlanSelection(userId, planState.selection);
    }
  }, [planState, userId]);

  const updatePlanSelection = (selection: LearningPlanSelection) => {
    setPlanState({ userId, selection });
  };

  const selectRoadmapAndSyncUrl = useCallback((roadmap: CatalogRoadmap | null) => {
    setSelectedRoadmap(roadmap);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (roadmap) {
        url.searchParams.set("roadmap", roadmap.id);
      } else {
        url.searchParams.delete("roadmap");
      }
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const roadmapId = params.get("roadmap");
      if (roadmapId) {
        const found = ALL_ROADMAPS.find((entry) => entry.id === roadmapId);
        setSelectedRoadmap(found ?? null);
      } else {
        setSelectedRoadmap(null);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const needle = query.trim().toLowerCase();
  const filterRoadmaps = (roadmaps: CatalogRoadmap[]) => {
    if (!needle) return roadmaps;
    return roadmaps.filter((roadmap) => roadmap.title.toLowerCase().includes(needle));
  };

  const handleOpenRoadmapFromPlan = (roadmapId: string) => {
    const roadmap = ALL_ROADMAPS.find((entry) => entry.id === roadmapId);
    if (roadmap) {
      setReturnToPlan(true);
      selectRoadmapAndSyncUrl(roadmap);
    }
  };

  const handleSelectRelatedRoadmap = (roadmapId: string) => {
    const roadmap = ALL_ROADMAPS.find((entry) => entry.id === roadmapId);
    if (roadmap) selectRoadmapAndSyncUrl(roadmap);
  };

  const handleRoadmapBack = () => {
    selectRoadmapAndSyncUrl(null);
    if (returnToPlan) setPlanOpen(true);
  };

  const filteredRoles = filterRoadmaps(ROLE_ROADMAPS);
  const filteredSkills = filterRoadmaps(SKILL_ROADMAPS);
  const filteredBestPractices = filterRoadmaps(BEST_PRACTICE_ROADMAPS);
  const isSearching = needle.length > 0;

  const showRoles =
    (selectedCategory === "all" || selectedCategory === "roles") &&
    (!isSearching || filteredRoles.length > 0);
  const showSkills =
    (selectedCategory === "all" || selectedCategory === "skills") &&
    (!isSearching || filteredSkills.length > 0);
  const showBestPractices =
    (selectedCategory === "all" || selectedCategory === "best-practices") &&
    (!isSearching || filteredBestPractices.length > 0);

  const totalFilteredResults =
    (showRoles ? filteredRoles.length : 0) +
    (showSkills ? filteredSkills.length : 0) +
    (showBestPractices ? filteredBestPractices.length : 0);

  const hasResults = totalFilteredResults > 0;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (query.trim().length > 0) {
        setQuery("");
      } else if (selectedRoadmap) {
        selectRoadmapAndSyncUrl(null);
      } else if (!isEmbedded) {
        onBack();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedRoadmap, isEmbedded, onBack, query, selectRoadmapAndSyncUrl]);

  const renderRoadmapCard = (roadmap: CatalogRoadmap) => {
    return (
      <button
        key={roadmap.id}
        type="button"
        onClick={() => selectRoadmapAndSyncUrl(roadmap)}
        className="group flex min-h-11 min-w-0 items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium leading-snug text-neutral-700 transition-colors duration-150 hover:bg-neutral-100 hover:text-neutral-950 active:bg-neutral-200 border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500/70"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="truncate group-hover:translate-x-0.5 transition-transform duration-150">
            {roadmap.title}
          </span>
          {roadmap.isPopular && (
            <span title="Popular roadmap" className="inline-flex shrink-0">
              <Star
                size={12}
                className="fill-neutral-500 text-neutral-500 transition-transform duration-150 group-hover:scale-110"
              />
            </span>
          )}
          {roadmap.isNew && (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
              New
            </span>
          )}
        </div>
        <ArrowUpRight
          size={14}
          aria-hidden="true"
          className="ml-2 shrink-0 text-neutral-400 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100"
        />
      </button>
    );
  };

  const selectedRoadmapView = selectedRoadmap
    ? (() => {
        const CustomRoadmapPage = getRoadmapPageById(selectedRoadmap.id);

        if (CustomRoadmapPage) {
          return (
            <div
              data-roadmap-detail-open="true"
              className={
                isEmbedded
                  ? "flex-1 w-full h-full min-w-0 relative overflow-y-auto overscroll-contain bg-white font-sans text-neutral-900"
                  : "fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-white font-sans text-neutral-900 animate-in fade-in duration-150"
              }
            >
              <Suspense fallback={<RoadmapPageSkeleton />}>
                <CustomRoadmapPage
                  onBack={handleRoadmapBack}
                  onSelectRoadmap={handleSelectRelatedRoadmap}
                />
              </Suspense>
              {(selectedRoadmap.id === "blockchain" || selectedRoadmap.id === "data-engineer") && (
                <button
                  type="button"
                  aria-label={returnToPlan ? "Back to learning plan" : "Back to roadmaps"}
                  onClick={handleRoadmapBack}
                  className="fixed left-5 top-5 z-[80] inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  <ArrowLeft size={16} strokeWidth={1.75} />
                </button>
              )}
            </div>
          );
        }

        return (
          <div
            data-roadmap-detail-open="true"
            className={
              isEmbedded
                ? "flex-1 w-full h-full min-w-0 relative overflow-y-auto overscroll-contain bg-white font-sans text-neutral-900"
                : "fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-white font-sans text-neutral-900 animate-in fade-in duration-150"
            }
          >
            <RoadmapPage
              roadmap={selectedRoadmap}
              onBack={handleRoadmapBack}
              backLabel={returnToPlan ? "Back to learning plan" : "Back to roadmaps"}
            />
          </div>
        );
      })()
    : null;

  if (planOpen) {
    return (
      <div className="relative flex h-full min-h-0 w-full flex-1 overflow-hidden bg-white">
        <div className={selectedRoadmap ? "hidden" : "absolute inset-0 z-10 overflow-y-auto"}>
          <LearningPlanBuilder
            catalog={ROADMAP_CATALOG}
            selection={planSelection}
            onChange={updatePlanSelection}
            onOpenRoadmap={handleOpenRoadmapFromPlan}
            onBack={() => {
              setReturnToPlan(false);
              setPlanOpen(false);
            }}
          />
        </div>
        {selectedRoadmap ? (
          <div className="absolute inset-0 z-20">{selectedRoadmapView}</div>
        ) : null}
      </div>
    );
  }

  if (selectedRoadmapView) return selectedRoadmapView;

  return (
    <div
      className={
        isEmbedded
          ? "explore-screen flex-1 w-full h-full min-w-0 relative overflow-y-auto overscroll-contain bg-white font-sans text-neutral-950"
          : "explore-screen fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-white font-sans text-neutral-950 animate-in fade-in duration-150"
      }
    >
      {!isEmbedded && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="fixed left-5 top-5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:text-neutral-950 cursor-pointer"
        >
          <ArrowLeft size={16} strokeWidth={1.75} />
        </button>
      )}

      <div
        className={`mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 pb-24 ${isEmbedded ? "pt-9 sm:pt-12" : "pt-16 sm:pt-20"}`}
      >
        <header className="flex flex-col gap-5 pb-2 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
          <div className="max-w-2xl">
            <h1 className="font-serif text-[46px] font-medium leading-[1.02] tracking-tight text-neutral-950 sm:text-[60px]">
              Roadmaps
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-7 text-neutral-600 sm:text-[16px]">
              Explore {totalRoadmaps} paths for your next role, skill, or engineering challenge.
            </p>
          </div>
          <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:mb-1 sm:w-auto">
            <label className="relative flex h-9 min-w-0 w-full max-w-[220px] items-center gap-2 rounded-full bg-neutral-100 px-3 text-neutral-500 transition-colors duration-200 focus-within:text-neutral-950 sm:w-[220px]">
              <Search size={15} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search roadmaps"
                aria-label="Search roadmaps"
                className="min-w-0 flex-1 bg-transparent text-[12.5px] text-neutral-950 outline-none placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden"
              />
              {query.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  title="Clear (Esc)"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] text-neutral-400 transition-colors hover:bg-white hover:text-neutral-900"
                >
                  ✕
                </button>
              )}
            </label>
            <button
              type="button"
              onClick={() => setPlanOpen(true)}
              aria-label={`${planSelectionCount ? "Open your learning plan" : "Build a learning plan"}, ${planSelectionCount} ${planSelectionCount === 1 ? "track" : "tracks"} selected`}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2"
            >
              {planSelectionCount > 0 ? "My plan" : "Build"}{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter roadmaps by category"
          className="mt-6 flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-neutral-100 w-fit select-none border-0"
        >
          {(
            [
              { id: "all", label: `All (${totalRoadmaps})` },
              { id: "roles", label: `Roles (${ROLE_ROADMAPS.length})` },
              { id: "skills", label: `Skills (${SKILL_ROADMAPS.length})` },
              { id: "best-practices", label: `Best practices (${BEST_PRACTICE_ROADMAPS.length})` },
            ] as const
          ).map(({ id, label }) => {
            const active = selectedCategory === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(id)}
                className={`px-2.5 py-1 text-[11px] rounded-md transition-all duration-150 cursor-pointer border-0 ${
                  active
                    ? "bg-neutral-900 text-white font-medium shadow-none"
                    : "text-neutral-500 hover:text-neutral-900 font-normal"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Live Search Count Feedback */}
        {isSearching && (
          <div className="mt-4 flex items-center justify-between text-[11px] text-neutral-500 font-mono tabular-nums">
            <span>
              Showing {totalFilteredResults} of {totalRoadmaps} roadmaps
            </span>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-neutral-500 hover:text-black underline underline-offset-2 transition-colors cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        <main className="mt-10 space-y-14 sm:mt-12 sm:space-y-16">
          {showRoles && (
            <section aria-label="Role-based roadmaps" className="py-1">
              <h2 className="font-serif text-[30px] font-medium tracking-tight text-neutral-950 sm:text-[34px]">
                Roles
              </h2>

              <div className={ROADMAP_GRID_CLASS}>{filteredRoles.map(renderRoadmapCard)}</div>
            </section>
          )}

          {showSkills && (
            <section aria-label="Skills roadmaps" className="py-1">
              <h2 className="font-serif text-[30px] font-medium tracking-tight text-neutral-950 sm:text-[34px]">
                Skills
              </h2>
              <div className={ROADMAP_GRID_CLASS}>{filteredSkills.map(renderRoadmapCard)}</div>
            </section>
          )}

          {showBestPractices && (
            <section aria-label="Best practices roadmaps" className="py-1">
              <h2 className="font-serif text-[30px] font-medium tracking-tight text-neutral-950 sm:text-[34px]">
                Best practices
              </h2>
              <div className={ROADMAP_GRID_CLASS}>
                {filteredBestPractices.map(renderRoadmapCard)}
              </div>
            </section>
          )}

          {isSearching && !hasResults && (
            <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
              <p className="text-[14px] font-medium text-neutral-600">
                No roadmaps match “{query.trim()}”
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-3 text-[13px] font-medium text-neutral-800 underline underline-offset-4 hover:text-black cursor-pointer"
              >
                Clear search
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default RoadmapExplorer;
