import React, { createContext, useContext, useReducer } from "react";
import type {
  ComparisonTablePayload,
  ComparisonWorkspaceCell,
  ComparisonWorkspaceCriterion,
  ComparisonWorkspaceEvidence,
} from "@charan-interiors/contracts";

export type Provenance = "user" | "sara";
export type ComparisonValue = string | number | boolean;

export interface ComparisonWorkspaceOption {
  id: string;
  name: string;
  values: Record<string, ComparisonValue>;
}

export interface ComparisonWorkspaceData {
  title?: string;
  options: ComparisonWorkspaceOption[];
  criteria: ComparisonWorkspaceCriterion[];
  cells: ComparisonWorkspaceCell[];
  evidence: ComparisonWorkspaceEvidence[];
  recommendation?: ComparisonTablePayload["recommendation"];
}

export interface ComparisonWorkspaceState {
  data: ComparisonWorkspaceData;
  provenance: Record<string, Provenance>;
  past: WorkspaceSnapshot[];
  future: WorkspaceSnapshot[];
  sort: { criterionId: string; direction: "asc" | "desc" } | null;
}

interface WorkspaceSnapshot {
  data: ComparisonWorkspaceData;
  provenance: Record<string, Provenance>;
  sort: ComparisonWorkspaceState["sort"];
}

type ActionSource = { source?: Provenance };

export type ComparisonWorkspaceAction =
  | ({ type: "setWeight"; criterionId: string; weight: number } & ActionSource)
  | ({ type: "setScore"; optionId: string; criterionId: string; score: number } & ActionSource)
  | ({
      type: "addOption";
      option: { id: string; name: string; values?: Record<string, ComparisonValue> };
    } & ActionSource)
  | ({ type: "removeOption"; optionId: string } & ActionSource)
  | ({ type: "addCriterion"; criterion: ComparisonWorkspaceCriterion } & ActionSource)
  | ({ type: "removeCriterion"; criterionId: string } & ActionSource)
  | ({ type: "sort"; criterionId: string; direction: "asc" | "desc" } & ActionSource)
  | ({ type: "clearSort" } & ActionSource)
  | { type: "undo" }
  | { type: "redo" };

const HISTORY_LIMIT = 50;

function cloneData(data: ComparisonWorkspaceData): ComparisonWorkspaceData {
  return {
    ...data,
    options: data.options.map((option) => ({ ...option, values: { ...option.values } })),
    criteria: data.criteria.map((criterion) => ({ ...criterion })),
    cells: data.cells.map((cell) => ({
      ...cell,
      evidenceIds: cell.evidenceIds ? [...cell.evidenceIds] : undefined,
    })),
    evidence: data.evidence.map((item) => ({ ...item })),
    recommendation: data.recommendation ? { ...data.recommendation } : undefined,
  };
}

function snapshot(state: ComparisonWorkspaceState): WorkspaceSnapshot {
  return {
    data: cloneData(state.data),
    provenance: { ...state.provenance },
    sort: state.sort ? { ...state.sort } : null,
  };
}

export function comparisonPayloadToWorkspace(
  payload: ComparisonTablePayload
): ComparisonWorkspaceData | null {
  if (!payload.criteria?.length || !payload.rows.length || !payload.columns.length) return null;

  const matchedCriteria = payload.columns.map((column) =>
    payload.criteria?.find(
      (criterion) => criterion.id === column.key || criterion.name === column.header
    )
  );
  if (
    matchedCriteria.some((criterion) => !criterion) ||
    new Set(matchedCriteria.map((criterion) => criterion?.id)).size !== matchedCriteria.length
  ) {
    return null;
  }
  const criteria = matchedCriteria.map((criterion) => ({ ...criterion! }));

  const cells: ComparisonWorkspaceCell[] = [];
  const options = payload.rows.map((row) => {
    const optionId = row.criterion;
    const values: Record<string, ComparisonValue> = {};
    payload.columns.forEach((column, columnIndex) => {
      const criterion = criteria[columnIndex]!;
      const detail = payload.cells?.find(
        (cell) => cell.optionId === optionId && cell.criterionId === criterion.id
      );
      const value = detail?.value ?? row[column.key] ?? "";
      values[criterion.id] = value;
      cells.push(detail ? { ...detail } : { optionId, criterionId: criterion.id, value });
    });
    return { id: optionId, name: optionId, values };
  });

  return {
    title: payload.title,
    options,
    criteria,
    cells,
    evidence: payload.evidence ? payload.evidence.map((item) => ({ ...item })) : [],
    recommendation: payload.recommendation ? { ...payload.recommendation } : undefined,
  };
}

export function createComparisonWorkspaceState(
  data: ComparisonWorkspaceData
): ComparisonWorkspaceState {
  return { data: cloneData(data), provenance: {}, past: [], future: [], sort: null };
}

function commit(
  state: ComparisonWorkspaceState,
  data: ComparisonWorkspaceData,
  provenance: Record<string, Provenance>,
  sort = state.sort
): ComparisonWorkspaceState {
  return {
    data,
    provenance,
    past: [...state.past.slice(-(HISTORY_LIMIT - 1)), snapshot(state)],
    future: [],
    sort,
  };
}

function mark(
  provenance: Record<string, Provenance>,
  field: string,
  source = "user" as Provenance
) {
  return { ...provenance, [field]: source };
}

export function comparisonWorkspaceReducer(
  state: ComparisonWorkspaceState,
  action: ComparisonWorkspaceAction
): ComparisonWorkspaceState {
  if (action.type === "undo") {
    const previous = state.past.at(-1);
    if (!previous) return state;
    return {
      ...previous,
      past: state.past.slice(0, -1),
      future: [snapshot(state), ...state.future].slice(0, HISTORY_LIMIT),
    };
  }
  if (action.type === "redo") {
    const next = state.future[0];
    if (!next) return state;
    return {
      ...next,
      past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
      future: state.future.slice(1),
    };
  }

  const source = action.source ?? "user";
  const data = cloneData(state.data);
  const provenance = { ...state.provenance };
  switch (action.type) {
    case "setWeight": {
      if (!Number.isFinite(action.weight) || action.weight < 0 || action.weight > 10) return state;
      const criterion = data.criteria.find((item) => item.id === action.criterionId);
      if (!criterion) return state;
      criterion.weight = action.weight;
      return commit(state, data, mark(provenance, `criteria.${criterion.id}.weight`, source));
    }
    case "setScore": {
      if (!Number.isFinite(action.score) || action.score < 0 || action.score > 10) return state;
      const cell = data.cells.find(
        (item) => item.optionId === action.optionId && item.criterionId === action.criterionId
      );
      if (!cell) return state;
      cell.score = action.score;
      return commit(
        state,
        data,
        mark(provenance, `cells.${cell.optionId}.${cell.criterionId}.score`, source)
      );
    }
    case "addOption": {
      if (!action.option.id.trim() || data.options.some((item) => item.id === action.option.id))
        return state;
      data.options.push({
        id: action.option.id,
        name: action.option.name,
        values: { ...action.option.values },
      });
      for (const criterion of data.criteria) {
        data.cells.push({
          optionId: action.option.id,
          criterionId: criterion.id,
          value: action.option.values?.[criterion.id] ?? "",
        });
        provenance[`cells.${action.option.id}.${criterion.id}.value`] = source;
      }
      return commit(state, data, mark(provenance, `options.${action.option.id}.added`, source));
    }
    case "removeOption": {
      if (!data.options.some((item) => item.id === action.optionId)) return state;
      data.options = data.options.filter((item) => item.id !== action.optionId);
      data.cells = data.cells.filter((cell) => cell.optionId !== action.optionId);
      if (data.recommendation?.optionId === action.optionId) {
        delete data.recommendation;
      }
      return commit(state, data, mark(provenance, `options.${action.optionId}.removed`, source));
    }
    case "addCriterion": {
      if (
        !action.criterion.id.trim() ||
        data.criteria.some((item) => item.id === action.criterion.id)
      )
        return state;
      data.criteria.push({ ...action.criterion });
      for (const option of data.options) {
        const value = option.values[action.criterion.id] ?? "";
        data.cells.push({ optionId: option.id, criterionId: action.criterion.id, value });
        provenance[`cells.${option.id}.${action.criterion.id}.value`] = source;
      }
      return commit(state, data, mark(provenance, `criteria.${action.criterion.id}.added`, source));
    }
    case "removeCriterion": {
      if (!data.criteria.some((item) => item.id === action.criterionId)) return state;
      data.criteria = data.criteria.filter((item) => item.id !== action.criterionId);
      data.cells = data.cells.filter((cell) => cell.criterionId !== action.criterionId);
      data.options = data.options.map((option) => {
        const values = { ...option.values };
        delete values[action.criterionId];
        return { ...option, values };
      });
      return commit(
        state,
        data,
        mark(provenance, `criteria.${action.criterionId}.removed`, source)
      );
    }
    case "sort": {
      if (!data.criteria.some((item) => item.id === action.criterionId)) return state;
      const cellValue = (option: ComparisonWorkspaceOption) =>
        data.cells.find(
          (cell) => cell.optionId === option.id && cell.criterionId === action.criterionId
        )?.value;
      const direction = action.direction === "asc" ? 1 : -1;
      data.options.sort((a, b) => {
        const left = cellValue(a);
        const right = cellValue(b);
        if (left === undefined || left === "") return right === undefined || right === "" ? 0 : 1;
        if (right === undefined || right === "") return -1;
        const comparison =
          typeof left === "number" && typeof right === "number"
            ? left - right
            : String(left).localeCompare(String(right));
        return comparison * direction;
      });
      const nextSort = { criterionId: action.criterionId, direction: action.direction };
      return commit(state, data, mark(provenance, "options.order", source), nextSort);
    }
    case "clearSort": {
      if (!state.sort) return state;
      return commit(state, data, mark(provenance, "options.order", source), null);
    }
  }
}

interface ComparisonWorkspaceContextValue {
  state: ComparisonWorkspaceState;
  dispatch: React.Dispatch<ComparisonWorkspaceAction>;
}

const ComparisonWorkspaceContext = createContext<ComparisonWorkspaceContextValue | null>(null);

export function ComparisonWorkspaceProvider({
  initialData,
  children,
}: {
  initialData: ComparisonWorkspaceData;
  children: React.ReactNode;
}) {
  const [state, dispatch] = useReducer(
    comparisonWorkspaceReducer,
    initialData,
    createComparisonWorkspaceState
  );
  return (
    <ComparisonWorkspaceContext.Provider value={{ state, dispatch }}>
      {children}
    </ComparisonWorkspaceContext.Provider>
  );
}

export function useComparisonWorkspace() {
  const context = useContext(ComparisonWorkspaceContext);
  if (!context)
    throw new Error("useComparisonWorkspace must be used inside ComparisonWorkspaceProvider.");
  return context;
}
