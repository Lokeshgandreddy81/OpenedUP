import test from "node:test";
import assert from "node:assert/strict";
import { ParsePdfChaptersRequestSchema } from "@charan-interiors/contracts";
import { readBlobAsBase64 } from "./imageProcessor";

test("readBlobAsBase64: converts a binary PDF blob to clean base64 data", async () => {
  const binaryContent = "%PDF-1.4 sample content for chapter testing";
  const blob = new Blob([binaryContent], { type: "application/pdf" });
  const base64 = await readBlobAsBase64(blob);

  assert.ok(base64.length > 0);
  const decoded = atob(base64);
  assert.equal(decoded, binaryContent);
});

test("PDF chapters request payload conforms to contract schema for anonymous base64", () => {
  const base64Data = btoa("%PDF-1.4 test document");
  const parsed = ParsePdfChaptersRequestSchema.safeParse({
    mimeType: "application/pdf",
    base64Data,
    fileName: "lecture.pdf",
    model: "gemini-3.8-flash",
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.base64Data, base64Data);
    assert.equal(parsed.data.storagePath, undefined);
  }
});

test("PDF chapters request payload conforms to contract schema for authenticated storagePath", () => {
  const parsed = ParsePdfChaptersRequestSchema.safeParse({
    mimeType: "application/pdf",
    storagePath: "user-123/lecture.pdf",
    fileName: "lecture.pdf",
    model: "gemini-3.8-flash",
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.storagePath, "user-123/lecture.pdf");
    assert.equal(parsed.data.base64Data, "");
  }
});
