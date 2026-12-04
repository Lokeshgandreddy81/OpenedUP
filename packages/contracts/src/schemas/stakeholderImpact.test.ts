import test from "node:test";
import assert from "node:assert/strict";
import { CompositePresentationPayloadSchema } from "./intelligentUi.js";

const stakeholderBlock = {
  kind: "stakeholder_impact",
  title: "Who is affected",
  stakeholders: [
    { id: "ops", name: "Operations", role: "Launch readiness" },
    { id: "support", name: "Customer support" },
  ],
  impacts: [
    {
      id: "ops-scope",
      stakeholderId: "ops",
      decision: "Smaller launch scope",
      impact: "Uses the existing readiness checklist.",
      basis: "Stated by the operations lead.",
    },
    {
      id: "support-date",
      stakeholderId: "support",
      decision: "Launch date",
      impact: "Needs the confirmed date before training.",
    },
  ],
};
const payload = (block: unknown) => ({
  type: "composite",
  title: "Launch impacts",
  blocks: [block],
});

test("stakeholder impact accepts named stakeholders and explicitly linked impacts", () => {
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload(stakeholderBlock)).success,
    true
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...stakeholderBlock,
        stakeholders: [{ id: "solo", name: "Unspecified stakeholder" }],
        impacts: [
          { id: "impact", stakeholderId: "solo", decision: "Plan", impact: "No basis provided." },
        ],
      })
    ).success,
    true
  );
});

test("stakeholder impact rejects duplicate IDs and unknown references", () => {
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...stakeholderBlock,
        stakeholders: [stakeholderBlock.stakeholders[0], stakeholderBlock.stakeholders[0]],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...stakeholderBlock,
        impacts: [{ ...stakeholderBlock.impacts[0], stakeholderId: "missing" }],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...stakeholderBlock,
        impacts: [{ ...stakeholderBlock.impacts[0], id: "impact", decision: "" }],
      })
    ).success,
    false
  );
});
