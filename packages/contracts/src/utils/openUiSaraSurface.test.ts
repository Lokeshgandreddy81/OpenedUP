import assert from "node:assert/strict";
import test from "node:test";
import { adaptOpenUiSaraSurface } from "./openUiSaraSurface.js";

test("adapts a static OpenUI Lang 1.1 Sara library program to the composite contract", () => {
  const result =
    adaptOpenUiSaraSurface(`root = Presentation("Why the sky appears blue", "A concise explanation", [scattering, takeaway])
scattering = Text("Scattering", "Air molecules scatter shorter wavelengths more strongly.")
takeaway = Callout("insight", "What we see", "The scattered light reaches our eyes from across the sky.")`);

  assert.equal(result.success, true);
  if (!result.success) return;
  assert.deepEqual(result.payload, {
    type: "composite",
    title: "Why the sky appears blue",
    subtitle: "A concise explanation",
    blocks: [
      {
        kind: "text",
        title: "Scattering",
        body: "Air molecules scatter shorter wavelengths more strongly.",
      },
      {
        kind: "callout",
        tone: "insight",
        title: "What we see",
        body: "The scattered light reaches our eyes from across the sky.",
      },
    ],
  });
});

test("supports JSON string escapes and optional titles", () => {
  const result =
    adaptOpenUiSaraSurface(`root = Presentation(${JSON.stringify("Line one\nLine two")}, null, [text])
text = Text(null, ${JSON.stringify('A quoted value: "safe"')})`);

  assert.equal(result.success, true);
  if (!result.success) return;
  assert.equal(result.payload.title, "Line one\nLine two");
  assert.equal(result.payload.blocks[0]?.kind, "text");
});

test("rejects unresolved, duplicated, or orphan child statements", () => {
  for (const program of [
    `root = Presentation("Title", null, [missing])\ntext = Text("Title", "Body")`,
    `root = Presentation("Title", null, [text, text])\ntext = Text("Title", "Body")`,
    `root = Presentation("Title", null, [text])\ntext = Text("Title", "Body")\nother = Text("Extra", "Orphan")`,
    `root = Presentation("Title", null, [text])\ntext = Text("Title", "Body")\ntext = Text("Duplicate", "Name")`,
  ]) {
    assert.equal(adaptOpenUiSaraSurface(program).success, false);
  }
});

test("rejects expressions, actions, queries, state, unknown components, and multiline calls", () => {
  const invalidPrograms = [
    `root = Presentation("Title", null, [text])\ntext = Text("Title", $body)`,
    `root = Presentation("Title", null, [text])\ntext = Text("Title", @ToAssistant("body"))`,
    `root = Presentation("Title", null, [text])\ntext = Query("get_data")`,
    `$body = "unsafe state"\nroot = Presentation("Title", null, [text])\ntext = Text("Title", "Body")`,
    `root = Presentation("Title", null, [text])\ntext = ArbitraryHtml("<script>")`,
    `root = Presentation("Title", null, [text])\ntext = Text(\n  "Title", "Body")`,
  ];

  for (const program of invalidPrograms) {
    assert.equal(adaptOpenUiSaraSurface(program).success, false);
  }
});

test("rejects invalid Sara component values through the shared composite schema", () => {
  const result = adaptOpenUiSaraSurface(
    `root = Presentation("Title", null, [callout])\ncallout = Callout("danger", null, "Body")`
  );

  assert.equal(result.success, false);
  if (result.success) return;
  assert.match(result.issues[0]?.message ?? "", /Invalid option/);
});
