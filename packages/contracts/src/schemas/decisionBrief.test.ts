import test from "node:test";
import assert from "node:assert/strict";
import { CompositePresentationPayloadSchema } from "./intelligentUi.js";

const brief = {
  kind: "decision_brief",
  title: "Decision brief",
  recommendation: "Choose the smaller launch scope.",
  options: [
    {
      id: "small",
      title: "Smaller launch",
      summary: "Start with the core workflow.",
      tradeoffs: ["Keeps scope focused."],
    },
    {
      id: "full",
      title: "Full launch",
      summary: "Include every feature.",
      tradeoffs: ["Depends on partner access."],
    },
  ],
  evidenceStatus: "provided",
  evidence: [
    { statement: "Budget fits the smaller scope.", source: "Budget review", support: "strong" },
  ],
  questionsStatus: "provided",
  openQuestions: ["When is partner access confirmed?"],
  nextStep: "Confirm the partner access date.",
};
const payload = (block: unknown) => ({ type: "composite", title: "Brief", blocks: [block] });

test("decision brief accepts sourced evidence, qualitative support, options, and questions", () => {
  assert.equal(CompositePresentationPayloadSchema.safeParse(payload(brief)).success, true);
});

test("decision brief requires explicit empty states and bounded unique options", () => {
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...brief,
        evidence: [],
        evidenceStatus: "none_supplied" as const,
        openQuestions: [],
        questionsStatus: "none_supplied" as const,
      })
    ).success,
    true
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...brief, evidence: [] })).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...brief, options: [brief.options[0], brief.options[0]] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...brief, evidence: [{ ...brief.evidence[0], support: "certain" }] })
    ).success,
    false
  );
});
