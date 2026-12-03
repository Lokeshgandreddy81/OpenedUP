import assert from "node:assert/strict";
import test from "node:test";
import { extractTurnSources } from "./turnSources.js";

test("extractTurnSources extracts deduplicated markdown/bare URLs and attached context files", () => {
  const sources = extractTurnSources({
    content: [
      "Check [React Docs](https://react.dev/reference) and https://react.dev/reference again.",
      "Also inspect https://nodejs.org/api/test.html.",
    ].join("\n"),
    payload: {
      context: {
        docTitle: "Spec",
        projectFiles: [{ name: "architecture.md", content: "System layout overview" }],
      },
    },
  });

  assert.equal(sources.length, 3);
  assert.deepEqual(sources[0], {
    title: "React Docs",
    url: "https://react.dev/reference",
    snippet: "react.dev",
    kind: "web",
  });
  assert.equal(sources[1]?.url, "https://nodejs.org/api/test.html");
  assert.equal(sources[2]?.kind, "file");
  assert.equal(sources[2]?.title, "architecture.md");
});
