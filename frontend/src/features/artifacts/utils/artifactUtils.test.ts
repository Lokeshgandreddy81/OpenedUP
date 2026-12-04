import assert from "node:assert/strict";
import test from "node:test";
import { diffArtifactContent } from "./artifactDiff";
import {
  formatArtifactSize,
  getArtifactExtension,
  getArtifactFileInfo,
  isRenderableMarkup,
  normalizeArtifactLanguage,
} from "./artifactFormats";

test("getArtifactFileInfo recognises SVG and XML files", () => {
  const svgInfo = getArtifactFileInfo("icon.svg");
  assert.deepEqual(svgInfo, { category: "Code", language: "svg" });

  const xmlInfo = getArtifactFileInfo("manifest.xml");
  assert.deepEqual(xmlInfo, { category: "Code", language: "xml" });

  const htmlInfo = getArtifactFileInfo("index.html");
  assert.deepEqual(htmlInfo, { category: "Code", language: "html" });
});

test("normalizeArtifactLanguage handles svg and markup aliases", () => {
  assert.equal(normalizeArtifactLanguage("svg"), "markup");
  assert.equal(normalizeArtifactLanguage("html"), "markup");
  assert.equal(normalizeArtifactLanguage("js"), "javascript");
  assert.equal(normalizeArtifactLanguage("typescript"), "typescript");
});

test("isRenderableMarkup detects HTML and SVG content and languages", () => {
  assert.equal(isRenderableMarkup("Code", "html"), true);
  assert.equal(isRenderableMarkup("Code", "svg"), true);
  assert.equal(isRenderableMarkup("Code", "xml"), true);
  assert.equal(isRenderableMarkup("Code", "markup"), true);
  assert.equal(isRenderableMarkup("Code", "python", "<svg viewBox='0 0 10 10'></svg>"), true);
  assert.equal(isRenderableMarkup("Code", "text", "<!doctype html><html></html>"), true);
  assert.equal(
    isRenderableMarkup("Code", "text", "   <!DOCTYPE HTML> \n <html><body>Hello</body></html>"),
    true
  );
  assert.equal(isRenderableMarkup("Code", "text", "  <SVG width='100' height='100'></SVG>"), true);
  assert.equal(isRenderableMarkup("Documents", "markdown"), false);
  assert.equal(isRenderableMarkup("Documents", "html", "<html></html>"), false);
  assert.equal(isRenderableMarkup("Documents", "svg", "<svg></svg>"), false);
  assert.equal(isRenderableMarkup("Code", "python", "print('hello')"), false);
  assert.equal(isRenderableMarkup("Code", undefined, undefined), false);
});

test("formatArtifactSize produces tabular-friendly human readable sizes", () => {
  assert.equal(formatArtifactSize(0), "0 B");
  assert.equal(formatArtifactSize(-100), "0 B");
  assert.equal(formatArtifactSize(NaN), "0 B");
  assert.equal(formatArtifactSize(Infinity), "0 B");
  assert.equal(formatArtifactSize(1), "1 B");
  assert.equal(formatArtifactSize(512), "512 B");
  assert.equal(formatArtifactSize(1023), "1023 B");
  assert.equal(formatArtifactSize(1024), "1.0 KB");
  assert.equal(formatArtifactSize(2048), "2.0 KB");
  assert.equal(formatArtifactSize(1024 * 1024 * 2.5), "2.5 MB");
});

test("getArtifactExtension maps SVG and common languages accurately", () => {
  assert.equal(getArtifactExtension("Code", "svg"), "svg");
  assert.equal(getArtifactExtension("Code", "html"), "html");
  assert.equal(getArtifactExtension("Code", "javascript"), "js");
  assert.equal(getArtifactExtension("Code", "TYPESCRIPT"), "ts");
  assert.equal(getArtifactExtension("Code", "python"), "py");
  assert.equal(getArtifactExtension("Code", "css"), "css");
  assert.equal(getArtifactExtension("Code", "scss"), "scss");
  assert.equal(getArtifactExtension("Code", "json"), "json");
  assert.equal(getArtifactExtension("Code", "yaml"), "yml");
  assert.equal(getArtifactExtension("Code", "rust"), "rs");
  assert.equal(getArtifactExtension("Code", "go"), "go");
  assert.equal(getArtifactExtension("Code", "unknown_lang"), "txt");
  assert.equal(getArtifactExtension("Documents"), "md");
  assert.equal(getArtifactExtension("Documents", "javascript"), "md");
});

test("getArtifactFileInfo handles edge cases, hidden files, and wide language matrix", () => {
  // Edge cases
  assert.equal(getArtifactFileInfo(""), null);
  assert.equal(getArtifactFileInfo("no-extension"), null);
  assert.equal(getArtifactFileInfo("trailing-dot."), null);

  // Wide language matrix
  assert.deepEqual(getArtifactFileInfo("app.py"), { category: "Code", language: "python" });
  assert.deepEqual(getArtifactFileInfo("main.rs"), { category: "Code", language: "rust" });
  assert.deepEqual(getArtifactFileInfo("query.sql"), { category: "Code", language: "sql" });
  assert.deepEqual(getArtifactFileInfo("script.sh"), { category: "Code", language: "bash" });
  assert.deepEqual(getArtifactFileInfo("config.yaml"), { category: "Code", language: "yaml" });
  assert.deepEqual(getArtifactFileInfo("notes.txt"), { category: "Documents", language: "text" });
  assert.deepEqual(getArtifactFileInfo("doc.markdown"), {
    category: "Documents",
    language: "markdown",
  });
  assert.equal(getArtifactFileInfo("binary.wasm"), null);
});

test("diffArtifactContent calculates split rows, line counts and changes", () => {
  const before = "line 1\nline 2 (old)\nline 3";
  const after = "line 1\nline 2 (new)\nline 3\nline 4";

  const diff = diffArtifactContent(before, after);
  assert.equal(diff.tooLarge, false);
  assert.equal(diff.addedCount, 2);
  assert.equal(diff.removedCount, 1);
  assert.ok(diff.splitRows.length >= 4);

  // First row is 'same'
  assert.equal(diff.splitRows[0]?.left?.kind, "same");
  assert.equal(diff.splitRows[0]?.right?.kind, "same");
  assert.equal(diff.splitRows[0]?.left?.text, "line 1");

  // Changed row
  assert.equal(diff.splitRows[1]?.left?.kind, "removed");
  assert.equal(diff.splitRows[1]?.left?.text, "line 2 (old)");
  assert.equal(diff.splitRows[1]?.right?.kind, "added");
  assert.equal(diff.splitRows[1]?.right?.text, "line 2 (new)");
});

test("diffArtifactContent handles identical, empty, disjoint, and overflow bounds", () => {
  // Empty
  const emptyDiff = diffArtifactContent("", "");
  assert.equal(emptyDiff.tooLarge, false);
  assert.equal(emptyDiff.addedCount, 0);
  assert.equal(emptyDiff.removedCount, 0);
  assert.equal(emptyDiff.splitRows.length, 1);
  assert.equal(emptyDiff.splitRows[0]?.left?.kind, "same");

  // Completely disjoint
  const disjoint = diffArtifactContent("alpha\nbeta", "gamma\ndelta");
  assert.equal(disjoint.addedCount, 2);
  assert.equal(disjoint.removedCount, 2);
  assert.equal(disjoint.tooLarge, false);

  // Overflow limit
  const hugeOld = Array(1500).fill("line").join("\n");
  const hugeNew = Array(1500).fill("other").join("\n");
  const overflow = diffArtifactContent(hugeOld, hugeNew);
  assert.equal(overflow.tooLarge, true);
  assert.equal(overflow.splitRows.length, 0);
});
