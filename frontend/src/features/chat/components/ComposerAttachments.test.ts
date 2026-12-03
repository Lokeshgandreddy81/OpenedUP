import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ComposerAttachments,
  formatAttachmentSize,
  getAttachmentVisualMeta,
  isImageAttachment,
} from "./ComposerAttachments.js";

test("formatAttachmentSize formats bytes, kilobytes, and megabytes cleanly", () => {
  assert.equal(formatAttachmentSize(512), "512 B");
  assert.equal(formatAttachmentSize(179_600), "179.6 KB");
  assert.equal(formatAttachmentSize(2_450_000), "2.5 MB");
});

test("getAttachmentVisualMeta classifies PDF, spreadsheet, code, text, and image files", () => {
  assert.equal(
    getAttachmentVisualMeta({ name: "05_Prompt_Engineering.pdf", type: "application/pdf" }).label,
    "PDF"
  );
  assert.equal(
    getAttachmentVisualMeta({ name: "metrics.csv", type: "text/csv" }).label,
    "CSV"
  );
  assert.equal(
    getAttachmentVisualMeta({ name: "config.json", type: "application/json" }).label,
    "JSON"
  );
  assert.equal(
    getAttachmentVisualMeta({ name: "notes.md", type: "text/markdown" }).label,
    "MD"
  );
  assert.equal(
    getAttachmentVisualMeta({ name: "screenshot.png", type: "image/png" }).label,
    "PNG"
  );
  assert.equal(isImageAttachment({ name: "diagram.png", type: "image/png" }), true);
  assert.equal(isImageAttachment({ name: "report.pdf", type: "application/pdf" }), false);
});

test("ComposerAttachments renders OpenCode-style compact cards for PDFs and images", () => {
  const markup = renderToStaticMarkup(
    createElement(ComposerAttachments, {
      attachments: [
        {
          id: "pdf-1",
          name: "04_The_Failure_Modes_of_Agentic_Systems.pdf",
          size: 179_600,
          type: "application/pdf",
          content: "Prompt engineering guide",
          previewUrl: "blob:http://localhost/pdf-1",
        },
        {
          id: "img-1",
          name: "Screenshot 2026-12-03.png",
          size: 42_000,
          type: "image/png",
          mimeType: "image/png",
          previewUrl: "data:image/png;base64,iVBORw0KGgo=",
        },
      ],
      isReadingFiles: false,
      fileReadProgress: null,
      onRemoveAttachment: () => {},
      onOpenImageLightbox: () => {},
    })
  );

  assert.match(markup, /04_The_Failure_Modes_of_Agentic_Systems\.pdf/);
  assert.match(markup, />PDF</);
  assert.match(markup, /Screenshot 2026-12-03\.png/);
  assert.match(markup, />PNG</);
  assert.match(markup, /aria-label="Preview 04_The_Failure_Modes_of_Agentic_Systems\.pdf"/);
  assert.match(markup, /aria-label="Remove 04_The_Failure_Modes_of_Agentic_Systems\.pdf"/);
  assert.match(markup, /aria-label="Preview Screenshot 2026-12-03\.png"/);
  assert.match(markup, /aria-label="Remove Screenshot 2026-12-03\.png"/);
});
