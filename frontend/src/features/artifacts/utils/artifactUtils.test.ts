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
  assert.equal(isRenderableMarkup("Code", "python", "<svg viewBox='0 0 10 10'></svg>"), true);
  assert.equal(isRenderableMarkup("Code", "text", "<!doctype html><html></html>"), true);
  assert.equal(isRenderableMarkup("Documents", "markdown"), false);
  assert.equal(isRenderableMarkup("Code", "python", "print('hello')"), false);
});

test("formatArtifactSize produces tabular-friendly human readable sizes", () => {
  assert.equal(formatArtifactSize(0), "0 B");
  assert.equal(formatArtifactSize(512), "512 B");
  assert.equal(formatArtifactSize(2048), "2.0 KB");
  assert.equal(formatArtifactSize(1024 * 1024 * 2.5), "2.5 MB");
});

test("getArtifactExtension maps SVG and common languages accurately", () => {
  assert.equal(getArtifactExtension("Code", "svg"), "svg");
  assert.equal(getArtifactExtension("Code", "html"), "html");
  assert.equal(getArtifactExtension("Code", "javascript"), "js");
  assert.equal(getArtifactExtension("Documents"), "md");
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
