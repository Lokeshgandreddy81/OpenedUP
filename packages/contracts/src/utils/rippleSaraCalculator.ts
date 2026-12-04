import { RippleCalculatorPayloadSchema } from "../schemas/intelligentUi.js";
import type { RippleCalculatorPayload } from "../types/intelligentUi.js";

export type RippleCalculatorResult =
  | { success: true; payload: RippleCalculatorPayload }
  | { success: false; issues: Array<{ path: string; message: string }> };

function fail(message: string, path = ""): RippleCalculatorResult {
  return { success: false, issues: [{ path, message }] };
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

/** Converts a host-catalog Ripple JSON surface into one Sara-owned local calculator. */
export function adaptRippleSaraCalculator(input: unknown): RippleCalculatorResult {
  let raw = input;
  if (typeof input === "string") {
    try {
      raw = JSON.parse(input);
    } catch {
      return fail("Ripple calculator must be valid JSON.");
    }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return fail("Ripple surface must be an object.");
  const spec = raw as Record<string, unknown>;
  if (!hasOnlyKeys(spec, ["version", "state", "ui"]))
    return fail("Ripple actions and unknown top-level fields are not supported.");
  if (spec.version !== "1.0" || !spec.ui || typeof spec.ui !== "object" || Array.isArray(spec.ui)) {
    return fail(
      "Only Ripple spec version 1.0 with a single SaraCalculator component is supported."
    );
  }
  const ui = spec.ui as Record<string, unknown>;
  if (!hasOnlyKeys(ui, ["type", "props"]))
    return fail("Ripple child trees and event handlers are not supported.", "ui");
  if (
    ui.type !== "SaraCalculator" ||
    !ui.props ||
    typeof ui.props !== "object" ||
    Array.isArray(ui.props)
  ) {
    return fail("Ripple surface must use Sara's registered SaraCalculator component.", "ui.type");
  }
  const props = ui.props as Record<string, unknown>;
  if (
    !hasOnlyKeys(props, [
      "title",
      "summary",
      "assumptions",
      "scenarioComparison",
      "expression",
      "resultLabel",
      "inputs",
    ])
  )
    return fail(
      "Unknown calculator props or model-supplied actions are not supported.",
      "ui.props"
    );
  const state = spec.state;
  if (!state || typeof state !== "object" || Array.isArray(state))
    return fail("Calculator state must be an object.", "state");
  const stateValues = state as Record<string, unknown>;
  if (
    !hasOnlyKeys(
      stateValues,
      Array.isArray(props.inputs)
        ? props.inputs.flatMap((entry) =>
            entry && typeof entry === "object" && "id" in entry
              ? [String((entry as { id: unknown }).id)]
              : []
          )
        : []
    )
  )
    return fail("State may contain only the declared numeric input values.", "state");
  if (!Array.isArray(props.inputs) || props.inputs.length < 1 || props.inputs.length > 4) {
    return fail("Calculator must declare one to four numeric inputs.", "ui.props.inputs");
  }
  const inputs = props.inputs.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return entry;
    const field = entry as Record<string, unknown>;
    if (!hasOnlyKeys(field, ["id", "label", "min", "max", "step", "control"]))
      return { ...field, unsupported: true };
    return {
      id: field.id,
      label: field.label,
      initialValue: stateValues[String(field.id)],
      min: field.min,
      max: field.max,
      ...(field.step !== undefined ? { step: field.step } : {}),
      ...(field.control !== undefined ? { control: field.control } : {}),
    };
  });
  const payload = {
    type: "ripple_calculator",
    title: props.title,
    summary: props.summary,
    ...(props.assumptions !== undefined ? { assumptions: props.assumptions } : {}),
    ...(props.scenarioComparison !== undefined
      ? { scenarioComparison: props.scenarioComparison }
      : {}),
    expression: props.expression,
    resultLabel: props.resultLabel,
    inputs,
  };
  const parsed = RippleCalculatorPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    };
  }
  try {
    evaluateRippleCalculatorExpression(
      parsed.data.expression,
      Object.fromEntries(parsed.data.inputs.map((field) => [field.id, field.initialValue]))
    );
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Calculator expression is invalid.",
      "expression"
    );
  }
  return { success: true, payload: parsed.data as RippleCalculatorPayload };
}

/** A bounded arithmetic evaluator: no JavaScript, property access, or function calls. */
export function evaluateRippleCalculatorExpression(
  expression: string,
  values: Record<string, number>
): number {
  if (expression.length > 200) throw new Error("Calculator expression is too long.");
  const tokens =
    expression.match(/state\.[a-z][a-z0-9_]{0,31}|(?:\d+(?:\.\d*)?|\.\d+)|[()+*/-]/g) ?? [];
  if (!tokens.length || tokens.join("") !== expression.replace(/\s+/g, ""))
    throw new Error("Only numeric literals, state fields, and basic arithmetic are allowed.");
  let cursor = 0;
  const parsePrimary = (): number => {
    const token = tokens[cursor++];
    if (!token) throw new Error("Calculator expression is incomplete.");
    if (token === "-") return -parsePrimary();
    if (token === "+") return parsePrimary();
    if (token === "(") {
      const value = parseSum();
      if (tokens[cursor++] !== ")")
        throw new Error("Calculator expression has unbalanced parentheses.");
      return value;
    }
    if (token.startsWith("state.")) {
      const value = values[token.slice(6)];
      if (typeof value !== "number" || !Number.isFinite(value))
        throw new Error(`Unknown calculator input ${token.slice(6)}.`);
      return value;
    }
    const value = Number(token);
    if (!Number.isFinite(value))
      throw new Error("Calculator expression contains an invalid number.");
    return value;
  };
  const parseProduct = (): number => {
    let value = parsePrimary();
    while (tokens[cursor] === "*" || tokens[cursor] === "/") {
      const operator = tokens[cursor++];
      const right = parsePrimary();
      if (operator === "/" && right === 0) throw new Error("Calculator cannot divide by zero.");
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  };
  const parseSum = (): number => {
    let value = parseProduct();
    while (tokens[cursor] === "+" || tokens[cursor] === "-") {
      const operator = tokens[cursor++];
      const right = parseProduct();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  };
  const result = parseSum();
  if (cursor !== tokens.length || !Number.isFinite(result))
    throw new Error("Calculator expression is invalid or outside the supported range.");
  return result;
}
