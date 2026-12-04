import test from "node:test";
import assert from "node:assert/strict";
import {
  romanToInteger,
  wordNumberToInteger,
  normalizeChapterNumber,
  extractChapterNumberFromObject,
  isChapterItem,
  sortChapterItems,
  stripChapterNumberPrefix,
} from "./chapterSorting.js";
import { formatDisplayTitle } from "./displayTitle.js";
import { deriveGanttSchedule } from "./ganttSchedule.js";
import type { GanttChartPayload } from "../types/intelligentUi.js";

test("romanToInteger: accurately converts Roman numerals and rejects invalid sequences", () => {
  assert.equal(romanToInteger("I"), 1);
  assert.equal(romanToInteger("IV"), 4);
  assert.equal(romanToInteger("ix"), 9);
  assert.equal(romanToInteger("XII"), 12);
  assert.equal(romanToInteger("XIV"), 14);
  assert.equal(romanToInteger("XXVI"), 26);
  assert.equal(romanToInteger("XXXII"), 32);
  assert.equal(romanToInteger("XL"), 40);
  assert.equal(romanToInteger("XC"), 90);
  assert.equal(romanToInteger("CD"), 400);
  assert.equal(romanToInteger("CM"), 900);
  assert.equal(romanToInteger("MCMXCIV"), 1994);

  // Invalid sequences or non-Roman strings
  assert.equal(romanToInteger(""), null);
  assert.equal(romanToInteger("ABC"), null);
  assert.equal(romanToInteger("IIII"), null);
  assert.equal(romanToInteger("VV"), null);
});

test("wordNumberToInteger: parses spelled-out English numbers", () => {
  assert.equal(wordNumberToInteger("zero"), null); // 0 returns null per wordNumberToInteger logic (total > 0)
  assert.equal(wordNumberToInteger("one"), 1);
  assert.equal(wordNumberToInteger("five"), 5);
  assert.equal(wordNumberToInteger("twelve"), 12);
  assert.equal(wordNumberToInteger("twenty-six"), 26);
  assert.equal(wordNumberToInteger("thirty two"), 32);
  assert.equal(wordNumberToInteger("ninety-nine"), 99);
  assert.equal(wordNumberToInteger("one hundred"), 100);

  // Invalid / unrecognized words
  assert.equal(wordNumberToInteger(""), null);
  assert.equal(wordNumberToInteger("unknown text"), null);
});

test("normalizeChapterNumber: normalizes diverse raw chapter representations", () => {
  // Direct numbers
  assert.equal(normalizeChapterNumber(1), 1);
  assert.equal(normalizeChapterNumber(42), 42);
  assert.equal(normalizeChapterNumber(0), 0);
  assert.equal(normalizeChapterNumber(-5), null);
  assert.equal(normalizeChapterNumber(NaN), null);
  assert.equal(normalizeChapterNumber(Infinity), null);

  // Front matter
  assert.equal(normalizeChapterNumber("Preface"), 0);
  assert.equal(normalizeChapterNumber("Table of Contents"), 0);
  assert.equal(normalizeChapterNumber("Executive Summary"), 0);

  // Back matter
  assert.equal(normalizeChapterNumber("Bibliography"), 2000);
  assert.equal(normalizeChapterNumber("Index"), 2000);
  assert.equal(normalizeChapterNumber("Glossary"), 2000);

  // Pure digits strings
  assert.equal(normalizeChapterNumber("32"), 32);
  assert.equal(normalizeChapterNumber("05"), 5);

  // Prefixed chapter names (multilingual & English)
  assert.equal(normalizeChapterNumber("Chapter 4"), 4);
  assert.equal(normalizeChapterNumber("Ch. 12: Advanced Mechanics"), 12);
  assert.equal(normalizeChapterNumber("Capítulo 7"), 7);
  assert.equal(normalizeChapterNumber("Chapitre 3"), 3);
  assert.equal(normalizeChapterNumber("Lektion 2"), 2);

  // Appendix / Annex lettered candidates
  assert.equal(normalizeChapterNumber("Appendix A"), 1001);
  assert.equal(normalizeChapterNumber("Appendix B"), 1002);
  assert.equal(normalizeChapterNumber("Annex C"), 1003);

  // Roman numeral in prefix
  assert.equal(normalizeChapterNumber("Chapter IV"), 4);
  assert.equal(normalizeChapterNumber("Sec. IX"), 9);

  // Spelled out words
  assert.equal(normalizeChapterNumber("Chapter Twenty-Six"), 26);

  // Standalone Roman numerals
  assert.equal(normalizeChapterNumber("VII"), 7);
  assert.equal(normalizeChapterNumber("xiv"), 14);

  // Empty / nullish
  assert.equal(normalizeChapterNumber(null), null);
  assert.equal(normalizeChapterNumber(undefined), null);
  assert.equal(normalizeChapterNumber(""), null);
});

test("extractChapterNumberFromObject: extracts correct numeric index across diverse object schemas", () => {
  assert.equal(extractChapterNumberFromObject({ chapter_number: 8 }), 8);
  assert.equal(extractChapterNumberFromObject({ chapter_title: "Chapter 15: Oscillations" }), 15);
  assert.equal(extractChapterNumberFromObject({ title: "Section 3" }), 3);
  assert.equal(extractChapterNumberFromObject({ name: "Appendix A" }), 1001);
  assert.equal(
    extractChapterNumberFromObject({
      receipts: [{ chapter_number: "4" }],
    }),
    4
  );
  assert.equal(
    extractChapterNumberFromObject({
      start_page: 120,
    }),
    120
  );
  assert.equal(
    extractChapterNumberFromObject({
      row: 7,
    }),
    7
  );
  assert.equal(extractChapterNumberFromObject(null), Infinity);
  assert.equal(extractChapterNumberFromObject({}), Infinity);
});

test("isChapterItem: discriminates chapter structures from arbitrary objects", () => {
  assert.equal(isChapterItem({ chapter_number: 1 }), true);
  assert.equal(isChapterItem({ start_page: 5 }), true);
  assert.equal(isChapterItem({ chapter_title: "Intro" }), true);
  assert.equal(isChapterItem({ receipts: [{ chapter_number: 2 }] }), true);
  assert.equal(isChapterItem({ name: "Chapter 1 Overview" }), true);
  assert.equal(isChapterItem({ name: "Unrelated Item" }), false);
  assert.equal(isChapterItem(null), false);
  assert.equal(isChapterItem("string"), false);
});

test("sortChapterItems: sorts multi-document chapters in logical sequence", () => {
  const items = [
    { doc_index: 2, chapter_number: 1, start_page: 1 },
    { doc_index: 1, chapter_number: 3, start_page: 45 },
    { doc_index: 1, chapter_number: 1, start_page: 5 },
    { doc_index: 1, chapter_number: 2, start_page: 20 },
  ];

  const sorted = sortChapterItems(items);
  assert.equal(sorted[0]!.doc_index, 1);
  assert.equal(sorted[0]!.chapter_number, 1);
  assert.equal(sorted[1]!.chapter_number, 2);
  assert.equal(sorted[2]!.chapter_number, 3);
  assert.equal(sorted[3]!.doc_index, 2);
});

test("stripChapterNumberPrefix: removes redundant chapter numbering from titles", () => {
  assert.equal(stripChapterNumberPrefix("Chapter 4: Linear Algebra", 4), "Linear Algebra");
  assert.equal(stripChapterNumberPrefix("Ch. IV - Advanced Vectors", 4), "Advanced Vectors");
  // Does not strip when chapter number does not match
  assert.equal(
    stripChapterNumberPrefix("Chapter 4: Linear Algebra", 5),
    "Chapter 4: Linear Algebra"
  );
  // Preserves empty and clean titles
  assert.equal(stripChapterNumberPrefix("", 1), "");
  assert.equal(stripChapterNumberPrefix("Quantum Mechanics", 1), "Quantum Mechanics");
});

test("formatDisplayTitle: formats raw filenames into clean editorial titles", () => {
  assert.equal(
    formatDisplayTitle("01_intro_to_AI_and_machine_learning.pdf"),
    "Intro to AI and Machine Learning.pdf"
  );
  assert.equal(
    formatDisplayTitle("/path/to/02-understanding-operating-systems.txt"),
    "Understanding Operating Systems.txt"
  );
  assert.equal(formatDisplayTitle(""), "");
});

test("deriveGanttSchedule: computes process turnaround, waiting times, and generates warnings", () => {
  const payload: GanttChartPayload = {
    type: "gantt",
    processes: [
      { id: "P1", label: "Process 1", start: 0, end: 4, duration: 4, arrivalTime: 0 },
      { id: "P2", label: "Process 2", start: 4, end: 7, duration: 3, arrivalTime: 1 },
      { id: "P3", label: "Process 3", start: 7, end: 8, duration: 1, arrivalTime: 2 },
    ],
  };

  const schedule = deriveGanttSchedule(payload);
  assert.equal(schedule.rows.length, 3);

  const p1 = schedule.rows.find((r) => r.id === "P1")!;
  assert.equal(p1.burstTime, 4);
  assert.equal(p1.completionTime, 4);
  assert.equal(p1.turnaroundTime, 4);
  assert.equal(p1.waitingTime, 0);

  const p2 = schedule.rows.find((r) => r.id === "P2")!;
  assert.equal(p2.burstTime, 3);
  assert.equal(p2.completionTime, 7);
  assert.equal(p2.turnaroundTime, 6); // 7 - 1
  assert.equal(p2.waitingTime, 3); // 6 - 3

  const p3 = schedule.rows.find((r) => r.id === "P3")!;
  assert.equal(p3.burstTime, 1);
  assert.equal(p3.completionTime, 8);
  assert.equal(p3.turnaroundTime, 6); // 8 - 2
  assert.equal(p3.waitingTime, 5); // 6 - 1

  // Average waiting time = (0 + 3 + 5) / 3 = 2.67
  assert.equal(schedule.averageWaitingTime, 2.67);
  // Average turnaround time = (4 + 6 + 6) / 3 = 5.33
  assert.equal(schedule.averageTurnaroundTime, 5.33);
  assert.equal(schedule.warnings.length, 0);
});

test("deriveGanttSchedule: flags overlaps and inverted intervals", () => {
  const overlappingPayload: GanttChartPayload = {
    type: "gantt",
    processes: [
      { id: "P1", label: "P1", start: 0, end: 5, duration: 5, arrivalTime: 0 },
      { id: "P2", label: "P2", start: 3, end: 8, duration: 5, arrivalTime: 0 },
    ],
  };

  const schedule = deriveGanttSchedule(overlappingPayload);
  assert.ok(schedule.warnings.some((w) => w.includes("overlaps another process")));
});

test("deriveGanttSchedule: handles preemptive segments, inverted intervals, and metric mismatches", () => {
  // Preemptive segments for P1 across disjoint time slots [0, 2] and [4, 7]
  const preemptivePayload: GanttChartPayload = {
    type: "gantt",
    processes: [
      { id: "P1", label: "P1", start: 0, end: 2, duration: 2, arrivalTime: 0 },
      { id: "P2", label: "P2", start: 2, end: 4, duration: 2, arrivalTime: 1 },
      { id: "P1", label: "P1", start: 4, end: 7, duration: 3, arrivalTime: 0 },
    ],
    metrics: {
      averageWaitingTime: 10.0, // intentional mismatch to trigger warning
      averageTurnaroundTime: 20.0,
    },
  };

  const preemptiveSchedule = deriveGanttSchedule(preemptivePayload);
  assert.equal(preemptiveSchedule.rows.length, 2);
  const p1 = preemptiveSchedule.rows.find((r) => r.id === "P1")!;
  assert.equal(p1.burstTime, 5); // 2 + 3
  assert.equal(p1.completionTime, 7);
  assert.equal(p1.turnaroundTime, 7); // 7 - 0
  assert.equal(p1.waitingTime, 2); // 7 - 5
  assert.ok(preemptiveSchedule.warnings.some((w) => w.includes("average metrics do not match")));

  // Anomaly warnings: inverted end < start, plotted duration mismatch, arrival violation
  const anomalyPayload: GanttChartPayload = {
    type: "gantt",
    processes: [{ id: "PX", label: "PX", start: 5, end: 2, duration: 1, arrivalTime: 6 }],
    table: [
      {
        id: "PY",
        arrivalTime: 0,
        burstTime: 5,
        completionTime: 5,
        turnaroundTime: 5,
        waitingTime: 0,
      },
    ],
  };

  const anomalySchedule = deriveGanttSchedule(anomalyPayload);
  assert.ok(
    anomalySchedule.warnings.some((w) => w.includes("end time earlier than its start time"))
  );
  assert.ok(anomalySchedule.warnings.some((w) => w.includes("differs from its plotted interval")));
  assert.ok(anomalySchedule.warnings.some((w) => w.includes("starts before its arrival time")));
  assert.ok(anomalySchedule.warnings.some((w) => w.includes("has no plotted interval")));
});

test("deriveGanttSchedule: handles empty processes gracefully", () => {
  const emptyPayload: GanttChartPayload = {
    type: "gantt",
    processes: [],
  };
  const emptySchedule = deriveGanttSchedule(emptyPayload);
  assert.equal(emptySchedule.rows.length, 0);
  assert.equal(emptySchedule.averageWaitingTime, 0);
  assert.equal(emptySchedule.averageTurnaroundTime, 0);
  assert.equal(emptySchedule.warnings.length, 0);
});
