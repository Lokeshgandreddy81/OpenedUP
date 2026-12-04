import test from "node:test";
import assert from "node:assert/strict";
import type { ReceiptRow } from "@charan-interiors/contracts";
import { applyCodeVerifiedDuplicates, computeShoeboxEngine } from "./engine.js";
import { generateRoadmapFromChapters } from "../../roadmaps/services/roadmapEngine.js";

function makeChapterRow(overrides: Partial<ReceiptRow> = {}): ReceiptRow {
  const rowNum = overrides.row ?? 1;
  return {
    id: `row_${rowNum}`,
    row: rowNum,
    photo_index: 1,
    doc_index: 1,
    doc_name: "Book One.pdf",
    segment_id: `seg_${rowNum}`,
    segment_type: "chapter",
    section_type: "chapter",
    box_2d: [100, 100, 900, 900],
    merchant: "Introduction",
    date: null,
    time: null,
    item_count: 1200,
    printed_total: null,
    handwritten_tip: null,
    final_total: null,
    currency: "USD",
    tax: null,
    tax_label: null,
    tax_id_or_vat: null,
    is_tax_invoice: null,
    category: "Other",
    card_last4: null,
    confidence: {
      merchant: 0.98,
      date: 1.0,
      printed_total: 1.0,
      handwritten_tip: 1.0,
      currency: 1.0,
      tax: 1.0,
    },
    flags: [],
    duplicate_of: null,
    duplicate_reason: null,
    chapter_number: 1,
    chapter_title: "Introduction",
    start_page: 1,
    end_page: 10,
    content: "Book One introductory discussion of linear algebra and eigenvalues.",
    extracted_text: "Book One introductory discussion of linear algebra and eigenvalues.",
    word_count: 1200,
    is_explicit_chapter: true,
    ...overrides,
  };
}

test("#8: computeShoeboxEngine does not emit receipt total/date errors or fail reconciliation on chapter rows", () => {
  const rows: ReceiptRow[] = [
    makeChapterRow({
      row: 1,
      chapter_number: 1,
      chapter_title: "Introduction",
      merchant: "Introduction",
      start_page: 1,
      end_page: 5,
    }),
    makeChapterRow({
      row: 2,
      chapter_number: 2,
      chapter_title: "Methods",
      merchant: "Methods",
      start_page: 6,
      end_page: 14,
    }),
  ];

  const batch = computeShoeboxEngine(rows, 1);
  assert.equal(batch.reconciliation.reconciles, true);
  assert.equal(batch.reconciliation.failureReason, null);
  assert.equal(batch.computedRows[0]?.needs_check, false);
  assert.equal(batch.computedRows[1]?.needs_check, false);
  for (const computed of batch.computedRows) {
    assert.ok(
      !computed.all_flags.some(
        (f) => f.note.includes("total unreadable") || f.note.includes("date unreadable")
      ),
      "Chapter rows must never receive receipt total/date unreadable errors"
    );
  }
});

test("#8: computeShoeboxEngine validates chapter page ordering while roadmap classifies back_matter without is_tax_invoice", () => {
  const badRangeRow = makeChapterRow({
    row: 1,
    chapter_number: 1,
    chapter_title: "Broken Chapter",
    merchant: "Broken Chapter",
    start_page: 9,
    end_page: 4,
  });

  const badBatch = computeShoeboxEngine([badRangeRow], 1);
  assert.equal(badBatch.computedRows[0]?.needs_check, true);
  assert.match(badBatch.computedRows[0]?.primary_flag_label || "", /invalid page range/i);

  const roadmapBatch = computeShoeboxEngine(
    [
      makeChapterRow({
        row: 1,
        chapter_number: 1,
        chapter_title: "Core Theory",
        merchant: "Core Theory",
        is_tax_invoice: null,
        start_page: 1,
        end_page: 10,
      }),
      makeChapterRow({
        row: 2,
        chapter_number: 2,
        chapter_title: "Further Reading",
        merchant: "Further Reading",
        segment_type: "back_matter",
        section_type: "back_matter",
        is_tax_invoice: false,
        start_page: 11,
        end_page: 15,
      }),
      makeChapterRow({
        row: 3,
        chapter_number: 3,
        chapter_title: "Final Reflections",
        merchant: "Final Reflections",
        segment_type: "chapter",
        section_type: "chapter",
        is_tax_invoice: false,
        start_page: 16,
        end_page: 20,
      }),
    ],
    1
  );

  const roadmap = generateRoadmapFromChapters(roadmapBatch.computedRows, "Test Book");

  const furtherReadingPhase = roadmap.phases.find((p) =>
    p.nodes.some((n) => n.title.includes("Further Reading"))
  );
  const reflectionsPhase = roadmap.phases.find((p) =>
    p.nodes.some((n) => n.title.includes("Final Reflections"))
  );
  assert.equal(furtherReadingPhase?.category, "reference");
  assert.equal(reflectionsPhase?.category, "advanced");
});

test("#9: applyCodeVerifiedDuplicates does not falsely flag common titles across PDFs or shared single-page sections", () => {
  const rows: ReceiptRow[] = [
    makeChapterRow({
      row: 1,
      photo_index: 1,
      doc_index: 1,
      doc_name: "Physics.pdf",
      chapter_number: 1,
      chapter_title: "Introduction",
      merchant: "Introduction",
      start_page: 1,
      end_page: 1,
      content: "Section 1: Introduction",
      extracted_text: "Section 1: Introduction",
    }),
    makeChapterRow({
      row: 2,
      photo_index: 1,
      doc_index: 1,
      doc_name: "Physics.pdf",
      chapter_number: 2,
      chapter_title: "Part 1: Mechanics",
      merchant: "Part 1: Mechanics",
      start_page: 1,
      end_page: 1,
      content: "Kinematics and Newton's laws of motion across inertial frames.",
      extracted_text: "Kinematics and Newton's laws of motion across inertial frames.",
    }),
    makeChapterRow({
      row: 3,
      photo_index: 2,
      doc_index: 2,
      doc_name: "History.pdf",
      chapter_number: 1,
      chapter_title: "Introduction",
      merchant: "Introduction",
      start_page: 1,
      end_page: 4,
      content:
        "This volume chronicles twentieth-century constitutional reforms in Europe and Asia over fifty years.",
      extracted_text:
        "This volume chronicles twentieth-century constitutional reforms in Europe and Asia over fifty years.",
    }),
    makeChapterRow({
      row: 4,
      photo_index: 2,
      doc_index: 2,
      doc_name: "History.pdf",
      chapter_number: 2,
      chapter_title: "Part 2: Mechanics",
      merchant: "Part 2: Mechanics",
      start_page: 5,
      end_page: 12,
      content: "Institutional mechanisms behind parliamentary ratification debates.",
      extracted_text: "Institutional mechanisms behind parliamentary ratification debates.",
    }),
  ];

  const checked = applyCodeVerifiedDuplicates(rows);
  for (const r of checked) {
    assert.equal(
      r.duplicate_of,
      null,
      `Row #${r.row} (${r.chapter_title}) should not be flagged as duplicate`
    );
  }
});

test("#9: applyCodeVerifiedDuplicates still detects true cross-document duplicates with identical text", () => {
  const repeatedText =
    "A long authentic body passage covering distributed consensus algorithms, state machine replication, quorum intersections, and safety invariants across asynchronous networks.";
  const rows: ReceiptRow[] = [
    makeChapterRow({
      row: 1,
      photo_index: 1,
      doc_index: 1,
      doc_name: "CopyA.pdf",
      chapter_title: "Consensus Protocols",
      merchant: "Consensus Protocols",
      start_page: 1,
      end_page: 8,
      content: repeatedText,
      extracted_text: repeatedText,
    }),
    makeChapterRow({
      row: 2,
      photo_index: 2,
      doc_index: 2,
      doc_name: "CopyB.pdf",
      chapter_title: "Consensus Protocols",
      merchant: "Consensus Protocols",
      start_page: 1,
      end_page: 8,
      content: repeatedText,
      extracted_text: repeatedText,
    }),
  ];

  const checked = applyCodeVerifiedDuplicates(rows);
  assert.equal(checked[0]?.duplicate_of, null);
  assert.equal(checked[1]?.duplicate_of, 1);
  assert.ok(checked[1]?.flags?.some((f) => f.type === "cross_document_duplicate"));
});
