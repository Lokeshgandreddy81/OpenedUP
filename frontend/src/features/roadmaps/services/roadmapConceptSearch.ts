import {
  ROADMAP_CATALOG,
  type RoadmapCatalogEntry,
  type RoadmapCategory,
} from "../data/roadmapCatalog";

export type RawConceptTuple = readonly string[];
export type RawConceptIndexMap = Record<string, ReadonlyArray<RawConceptTuple>>;

export interface IndexedRoadmapConcept {
  roadmapId: string;
  roadmapTitle: string;
  category: RoadmapCategory;
  nodeId: string;
  title: string;
  titleLower: string;
  context: string;
  contextLower: string;
}

export interface ConceptSearchMatch {
  roadmapId: string;
  roadmapTitle: string;
  category: RoadmapCategory;
  nodeId: string;
  title: string;
  context: string;
}

let cachedRawIndex: RawConceptIndexMap | null = null;
let cachedEntries: IndexedRoadmapConcept[] | null = null;
let loadingPromise: Promise<IndexedRoadmapConcept[]> | null = null;
let rawLoadingPromise: Promise<RawConceptIndexMap> | null = null;

export async function loadRawRoadmapConceptIndex(): Promise<RawConceptIndexMap> {
  if (cachedRawIndex) return cachedRawIndex;
  if (!rawLoadingPromise) {
    rawLoadingPromise = import("../data/roadmapConceptIndex.json")
      .then((mod) => {
        cachedRawIndex = (mod.default ?? mod) as RawConceptIndexMap;
        return cachedRawIndex;
      })
      .catch((error) => {
        rawLoadingPromise = null;
        throw error;
      });
  }
  return rawLoadingPromise;
}

export function buildConceptEntries(
  rawIndex: RawConceptIndexMap,
  catalog: readonly RoadmapCatalogEntry[] = ROADMAP_CATALOG
): IndexedRoadmapConcept[] {
  const catalogById = new Map(catalog.map((entry) => [entry.id, entry]));
  const entries: IndexedRoadmapConcept[] = [];

  for (const [roadmapId, tuples] of Object.entries(rawIndex)) {
    const meta = catalogById.get(roadmapId);
    if (!meta || !Array.isArray(tuples)) continue;

    for (const tuple of tuples) {
      if (!Array.isArray(tuple) || tuple.length < 2) continue;
      const [nodeId, title, stageContext = ""] = tuple;
      if (!nodeId || !title) continue;

      entries.push({
        roadmapId,
        roadmapTitle: meta.title,
        category: meta.category,
        nodeId,
        title,
        titleLower: title.toLowerCase(),
        context: stageContext,
        contextLower: stageContext.toLowerCase(),
      });
    }
  }

  return entries;
}

export async function loadRoadmapConceptIndex(): Promise<IndexedRoadmapConcept[]> {
  if (cachedEntries) return cachedEntries;
  if (!loadingPromise) {
    loadingPromise = loadRawRoadmapConceptIndex()
      .then((raw) => {
        cachedEntries = buildConceptEntries(raw);
        return cachedEntries;
      })
      .catch((error) => {
        loadingPromise = null;
        throw error;
      });
  }
  return loadingPromise;
}

function scoreMatch(entry: IndexedRoadmapConcept, needle: string, tokens: string[]): number {
  if (entry.titleLower === needle) return 100;
  if (entry.titleLower.startsWith(needle)) return 85;
  if (entry.titleLower.includes(needle)) return 70;

  let allTokensInTitle = true;
  for (const token of tokens) {
    if (!entry.titleLower.includes(token)) {
      allTokensInTitle = false;
      break;
    }
  }
  if (allTokensInTitle) return 55;

  const combined = `${entry.titleLower} ${entry.contextLower} ${entry.roadmapTitle.toLowerCase()}`;
  for (const token of tokens) {
    if (!combined.includes(token)) return 0;
  }
  return 35;
}

export function searchRoadmapConcepts(
  entries: readonly IndexedRoadmapConcept[],
  query: string,
  categoryFilter: "all" | "roles" | "skills" | "best-practices" = "all",
  limit = 16
): ConceptSearchMatch[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];

  const tokens = needle.split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];

  const requiredCategory: RoadmapCategory | null =
    categoryFilter === "roles"
      ? "role"
      : categoryFilter === "skills"
        ? "skill"
        : categoryFilter === "best-practices"
          ? "best-practice"
          : null;

  const scored: Array<{ score: number; entry: IndexedRoadmapConcept }> = [];

  for (const entry of entries) {
    if (requiredCategory && entry.category !== requiredCategory) continue;
    const score = scoreMatch(entry, needle, tokens);
    if (score <= 0) continue;
    scored.push({ score, entry });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.entry.title.length !== b.entry.title.length) {
      return a.entry.title.length - b.entry.title.length;
    }
    return a.entry.roadmapTitle.localeCompare(b.entry.roadmapTitle);
  });

  const seenTitleAndRoadmap = new Set<string>();
  const results: ConceptSearchMatch[] = [];
  for (const { entry } of scored) {
    const dedupeKey = `${entry.roadmapId}::${entry.nodeId}`;
    if (seenTitleAndRoadmap.has(dedupeKey)) continue;
    seenTitleAndRoadmap.add(dedupeKey);

    results.push({
      roadmapId: entry.roadmapId,
      roadmapTitle: entry.roadmapTitle,
      category: entry.category,
      nodeId: entry.nodeId,
      title: entry.title,
      context: entry.context,
    });
    if (results.length >= limit) break;
  }

  return results;
}
