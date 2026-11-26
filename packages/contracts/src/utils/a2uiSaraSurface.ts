import { CompositePresentationPayloadSchema } from "../schemas/intelligentUi.js";
import type { CompositePresentationPayload } from "../types/intelligentUi.js";

export const SARA_A2UI_CATALOG_ID = "tosara.in:intelligent-ui:v0.9.1";

export type A2uiSurfaceResult =
  | { success: true; payload: CompositePresentationPayload }
  | { success: false; issues: Array<{ path: string; message: string }> };

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(value: JsonRecord, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function containsUnsupportedProtocolField(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsUnsupportedProtocolField);
  if (!isRecord(value)) return false;
  if (
    Object.keys(value).some((key) =>
      ["action", "functionCall", "@path", "@call", "@catalogId", "@checks", "url", "href"].includes(
        key
      )
    )
  ) {
    return true;
  }
  return Object.values(value).some(containsUnsupportedProtocolField);
}

function invalid(message: string, path = ""): A2uiSurfaceResult {
  return { success: false, issues: [{ path, message }] };
}

/**
 * Adapts the static, Sara-catalog subset of A2UI v0.9.1 JSONL into the existing
 * composite contract. Sara's shared composite schema remains the final validator.
 */
export function adaptA2uiSaraSurface(input: unknown): A2uiSurfaceResult {
  if (typeof input !== "string" || input.length > 48_000) {
    return invalid("A2UI surface must be JSONL under 48 KB.");
  }

  const lines = input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length !== 2) {
    return invalid("Sara supports one createSurface followed by one updateComponents message.");
  }

  let createMessage: unknown;
  let updateMessage: unknown;
  try {
    createMessage = JSON.parse(lines[0]!);
    updateMessage = JSON.parse(lines[1]!);
  } catch {
    return invalid("Each A2UI protocol line must contain valid JSON.");
  }

  if (!isRecord(createMessage) || !isRecord(updateMessage)) {
    return invalid("A2UI messages must be JSON objects.");
  }
  const create = createMessage.createSurface;
  const update = updateMessage.updateComponents;
  if (
    createMessage.version !== "v0.9.1" ||
    !hasOnlyKeys(createMessage, ["version", "createSurface"]) ||
    !isRecord(create) ||
    !hasOnlyKeys(create, ["surfaceId", "catalogId"]) ||
    updateMessage.version !== "v0.9.1" ||
    !hasOnlyKeys(updateMessage, ["version", "updateComponents"]) ||
    !isRecord(update) ||
    !hasOnlyKeys(update, ["surfaceId", "components"])
  ) {
    return invalid(
      "Only the static A2UI v0.9.1 createSurface/updateComponents protocol is supported."
    );
  }

  if (
    typeof create.surfaceId !== "string" ||
    !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(create.surfaceId) ||
    create.surfaceId !== update.surfaceId ||
    create.catalogId !== SARA_A2UI_CATALOG_ID
  ) {
    return invalid("The A2UI surface must use the matching surface ID and Sara catalog.");
  }
  if (
    !Array.isArray(update.components) ||
    update.components.length < 2 ||
    update.components.length > 13
  ) {
    return invalid("A Sara A2UI surface needs a root and between one and twelve content blocks.");
  }
  if (containsUnsupportedProtocolField(update.components)) {
    return invalid(
      "Actions, bindings, checks, and link properties are not supported in Sara's A2UI catalog."
    );
  }

  const componentMap = new Map<string, JsonRecord>();
  for (const [index, value] of update.components.entries()) {
    if (
      !isRecord(value) ||
      typeof value.id !== "string" ||
      !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(value.id) ||
      typeof value.component !== "string"
    ) {
      return invalid(
        "Every component needs a valid ID and a Sara catalog component name.",
        `components.${index}`
      );
    }
    if (componentMap.has(value.id)) {
      return invalid("Component IDs must be unique.", `components.${index}.id`);
    }
    componentMap.set(value.id, value);
  }

  const root = componentMap.get("root");
  if (
    !root ||
    root.component !== "Presentation" ||
    !hasOnlyKeys(root, ["id", "component", "title", "subtitle", "children"]) ||
    typeof root.title !== "string" ||
    !Array.isArray(root.children) ||
    root.children.length < 1 ||
    root.children.length > 12
  ) {
    return invalid(
      "The root must be a Presentation with a title and declared child IDs.",
      "components.root"
    );
  }

  const childIds = root.children;
  if (
    childIds.some((id) => typeof id !== "string") ||
    new Set(childIds).size !== childIds.length ||
    componentMap.size !== childIds.length + 1
  ) {
    return invalid(
      "Every content component must be referenced exactly once by the Presentation root.",
      "components.root.children"
    );
  }

  const common = ["id", "component"];
  const allowedByType: Record<string, string[]> = {
    Text: [...common, "title", "text"],
    Callout: [...common, "title", "tone", "body"],
    Steps: [...common, "title", "steps"],
    TaskPlan: [...common, "title", "steps"],
    Comparison: [...common, "title", "items"],
    Diagram: [...common, "title", "direction", "nodes", "edges"],
    Chart: [...common, "chart"],
  };
  const blocks: unknown[] = [];
  for (const [index, id] of childIds.entries()) {
    const component = componentMap.get(id as string);
    if (!component || component.children !== undefined || component.child !== undefined) {
      return invalid(
        "Presentation children must reference declared Sara content components.",
        `components.root.children.${index}`
      );
    }

    const allowed = allowedByType[component.component as string];
    if (!allowed || !hasOnlyKeys(component, allowed)) {
      return invalid(
        "This component or one of its properties is not in Sara's A2UI catalog.",
        `components.${id}`
      );
    }

    switch (component.component) {
      case "Text":
        blocks.push({
          kind: "text",
          ...(component.title ? { title: component.title } : {}),
          body: component.text,
        });
        break;
      case "Callout":
        blocks.push({
          kind: "callout",
          ...(component.title ? { title: component.title } : {}),
          tone: component.tone,
          body: component.body,
        });
        break;
      case "Steps":
        blocks.push({
          kind: "steps",
          ...(component.title ? { title: component.title } : {}),
          steps: component.steps,
        });
        break;
      case "TaskPlan":
        blocks.push({
          kind: "plan",
          ...(component.title ? { title: component.title } : {}),
          steps: component.steps,
        });
        break;
      case "Comparison":
        blocks.push({
          kind: "comparison",
          ...(component.title ? { title: component.title } : {}),
          items: component.items,
        });
        break;
      case "Diagram":
        blocks.push({
          kind: "diagram",
          ...(component.title ? { title: component.title } : {}),
          direction: component.direction,
          nodes: component.nodes,
          edges: component.edges,
        });
        break;
      case "Chart":
        blocks.push({ kind: "chart", chart: component.chart });
        break;
    }
  }

  const parsed = CompositePresentationPayloadSchema.safeParse({
    type: "composite",
    title: root.title,
    ...(typeof root.subtitle === "string" ? { subtitle: root.subtitle } : {}),
    blocks,
  });
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }
  const { subtitle, ...payload } = parsed.data;
  return {
    success: true,
    payload: { ...payload, ...(subtitle ? { subtitle } : {}) } as CompositePresentationPayload,
  };
}
