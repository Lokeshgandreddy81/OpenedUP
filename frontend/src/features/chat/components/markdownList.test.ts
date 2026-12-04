import test from "node:test";
import assert from "node:assert/strict";
import { parseMixedMarkdownList } from "./markdownList";

test("mixed markdown lists preserve nested bullet children beneath ordered steps", () => {
  const parsed = parseMixedMarkdownList(
    [
      "1. Prepare the data",
      "   - Validate each row",
      "   - Remove duplicates",
      "2. Train the model",
    ],
    0
  );

  assert.deepEqual(
    parsed?.items.map((item) => ({
      text: item.text,
      ordered: item.ordered,
      children: item.children.map((child) => child.text),
    })),
    [
      {
        text: "Prepare the data",
        ordered: true,
        children: ["Validate each row", "Remove duplicates"],
      },
      { text: "Train the model", ordered: true, children: [] },
    ]
  );
  assert.equal(parsed?.endIndex, 4);
});

test("mixed markdown lists preserve ordered children beneath bullet items", () => {
  const parsed = parseMixedMarkdownList(["- Configure the service", "  3. Add a health check"], 0);

  assert.equal(parsed?.items[0]?.children[0]?.ordered, true);
  assert.equal(parsed?.items[0]?.children[0]?.ordinal, 3);
  assert.equal(parsed?.items[0]?.children[0]?.text, "Add a health check");
});

test("same-type lists remain with the existing list renderer", () => {
  assert.equal(parseMixedMarkdownList(["- First", "  - Nested"], 0), null);
  assert.equal(parseMixedMarkdownList(["1. First", "  2. Nested"], 0), null);
});
