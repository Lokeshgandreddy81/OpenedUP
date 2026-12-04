import assert from "node:assert/strict";
import test from "node:test";
import {
  collectMarkdownSectionHeadings,
  isMarkdownFenceClose,
  isMarkdownFenceOpen,
  parseMarkdownFence,
} from "./markdownFenceUtils.js";

test("recognizes CommonMark fences indented by up to three spaces", () => {
  assert.deepEqual(parseMarkdownFence("   ```mermaid"), {
    character: "`",
    length: 3,
    info: "mermaid",
  });
  assert.deepEqual(parseMarkdownFence("  ~~~~json"), { character: "~", length: 4, info: "json" });
  assert.equal(parseMarkdownFence("    ```mermaid"), null);
  assert.equal(parseMarkdownFence("```bad`info"), null);
});

test("requires a matching fence character and at least the opening length", () => {
  const fence = parseMarkdownFence("  ````mermaid");
  assert.ok(fence);
  assert.equal(isMarkdownFenceClose("   `````", fence), true);
  assert.equal(isMarkdownFenceClose("   ```", fence), false);
  assert.equal(isMarkdownFenceClose("   ~~~~", fence), false);
});

test("section navigation ignores headings inside indented and long fences", () => {
  const headings = collectMarkdownSectionHeadings([
    "# Visible heading",
    "  ````mermaid",
    "### Source heading must stay hidden",
    "  ````",
    "## Also visible",
    "~~~text",
    "### Hidden tilde heading",
    "~~~",
    "~~~~mermaid",
    "# Hidden mermaid comment heading",
    "~~~~",
  ]);

  assert.deepEqual(
    headings.map(({ text }) => text),
    ["Visible heading", "Also visible"]
  );
});

test("isMarkdownFenceOpen recognizes backtick and tilde visual fences and rejects invalid fences", () => {
  assert.equal(isMarkdownFenceOpen("~~~mermaid"), true);
  assert.equal(isMarkdownFenceOpen("  ~~~flowchart LR"), true);
  assert.equal(isMarkdownFenceOpen("   ~~~sara-ui:chart"), true);
  assert.equal(isMarkdownFenceOpen("```sequenceDiagram"), true);
  assert.equal(isMarkdownFenceOpen("    ~~~mermaid"), false);
  assert.equal(isMarkdownFenceOpen("```mermaid`bad"), false);
  assert.equal(isMarkdownFenceOpen("Plain paragraph text"), false);
});
