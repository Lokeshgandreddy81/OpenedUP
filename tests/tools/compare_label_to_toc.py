#!/usr/bin/env python3
"""
Diagnostic comparison script:
Compares draft segment titles in fixtures/eval/dev/task_decomposition_bible.json
against the printed-TOC lines extracted from physical pages 1 and 2 of the Task Bible PDF.
Uses eval.metrics.matching.compute_title_similarity.
"""

import sys
import json
from pathlib import Path

# Ensure repo root is on sys.path
REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from eval.metrics.matching import compute_title_similarity

LABEL_PATH = REPO_ROOT / "fixtures/eval/dev/task_decomposition_bible.json"

# 63 printed-TOC content entries extracted from physical pages 1 and 2 (folios 2 and 3)
# (excluding document running headers and page numbers)
TOC_ENTRIES_63 = [
    # Page 1 (Folio 2)
    "PART I — FOUNDATIONS OF DECOMPOSITION",
    "Chapter 1    Why Decomposition Is the Master Skill",
    "Chapter 2    The Cost of Under- and Over-Decomposition",
    "Chapter 3    Atomic Tasks — The Unit of Work",
    "Chapter 4    The Dependency Graph Mental Model",
    "Chapter 5    Decomposition vs. Delegation",
    "PART II — THE CORE FRAMEWORKS",
    "Chapter 6    Top-Down Decomposition (Goal → Milestones → Tasks)",
    "Chapter 7    Bottom-Up Decomposition (Capability Inventory)",
    "Chapter 8    The Work Breakdown Structure (WBS)",
    "Chapter 9    MECE — Mutually Exclusive, Collectively Exhaustive",
    "Chapter 10    The INVEST Criteria for Task Quality",
    "PART III — DECOMPOSING FOR HUMAN TEAMS",
    "Chapter 11    From Epics to Stories to Tasks",
    "Chapter 12    Estimation After Decomposition",
    "Chapter 13    Sequencing and Critical Path",
    "Chapter 14    Parallelization and Team Assignment",
    "Chapter 15    Handling Ambiguous or Exploratory Work",
    "PART IV — DECOMPOSING FOR AI AGENTS",
    "Chapter 16    Why LLM Task Decomposition Is Different",
    "Chapter 17    The Context Window as a Decomposition Constraint",
    "Chapter 18    Chain-of-Thought vs. Task Decomposition",
    "Chapter 19    The TASK.md Schema for Agent Handoff",
    "Chapter 20    Subagent Decomposition Patterns",
    "PART V — MULTI-AGENT AND SWARM DECOMPOSITION",
    "Chapter 21    Single Agent vs. Multi-Agent Thresholds",
    "Chapter 22    The Orchestrator-Worker Pattern",
    "Chapter 23    Decomposing for Parallel Agent Execution",
    "Chapter 24    Avoiding Task Collision and Race Conditions",
    "Chapter 25    The Evaluator-Optimizer Loop",
    "Chapter 26    Token Budget Management",
    "PART VI — DEPENDENCY AND SEQUENCING",
    "Chapter 27    Building the Dependency Graph",
    "Chapter 28    Critical Path Analysis",
    # Page 2 (Folio 3)
    "Chapter 29    Identifying False Dependencies",
    "Chapter 30    Circular Dependency Detection and Resolution",
    "Chapter 31    Buffering and Slack",
    "PART VII — QUALITY AND VALIDATION",
    "Chapter 32    Definition of Done at the Task Level",
    "Chapter 33    The Verification Task Pattern",
    "Chapter 34    Quality Gates Between Decomposition Levels",
    "Chapter 35    Common Decomposition Anti-Patterns",
    "Chapter 36    Recomposition — Verifying the Parts Sum to the Whole",
    "PART VIII — ADVANCED TECHNIQUES",
    "Chapter 37    Recursive Decomposition",
    "Chapter 38    Decomposing Uncertain or Research-Heavy Work",
    "Chapter 39    Decomposition Under Changing Requirements",
    "Chapter 40    Decomposing for Incident Response",
    "Chapter 41    Decomposing Large Refactors",
    "Chapter 42    Cross-Functional Decomposition (Design, Eng, QA, Data)",
    "PART IX — REFERENCE & FIELD MANUAL",
    "Chapter 43    The Master Decomposition Checklist",
    "Chapter 44    Templates Quick Reference",
    "Chapter 45    The 20 Most Common Decomposition Failures",
    "Chapter 46    A Worked Example End-to-End",
    "Chapter 47    The Practitioner's Daily Practice",
    "APPENDICES",
    "Appendix A    Task Decomposition Templates",
    "Appendix B    WBS Template",
    "Appendix C    TASK.md / Agent Schema Library",
    "Appendix D    Estimation Reference Tables",
    "Appendix E    Decomposition Glossary",
    "Appendix F    The 14-Day Onboarding Plan",
]

# 64 lines including the TOC page title 'TABLE OF CONTENTS'
TOC_LINES_64 = ["TABLE OF CONTENTS"] + TOC_ENTRIES_63


def run_comparison(toc_lines, title_desc):
    with open(LABEL_PATH) as f:
        data = json.load(f)

    segments = data.get("segments", [])
    print(f"================================================================================")
    print(f"COMPARISON AGAINST {title_desc.upper()} ({len(toc_lines)} LINES)")
    print(f"Total Draft Segments: {len(segments)}")
    print(f"================================================================================")

    matched_toc = set()
    unmatched_draft = []

    for idx, seg in enumerate(segments):
        draft_title = seg["title"]
        best_score = -1.0
        best_toc_line = ""

        for toc_line in toc_lines:
            score = compute_title_similarity(draft_title, toc_line)
            if score > best_score:
                best_score = score
                best_toc_line = toc_line

        if best_score >= 0.85:
            matched_toc.add(best_toc_line)
            status = "MATCH (>=0.85)"
        else:
            unmatched_draft.append((idx, draft_title, best_score, best_toc_line))
            status = "NO MATCH (<0.85)"

        print(f"[{idx:02d}] {draft_title!r}")
        print(f"     <--> {best_toc_line!r}")
        print(f"     score={best_score:.4f} | {status}")

    print(f"\n--- DRAFT SEGMENTS WITH NO TOC LINE AT SCORE >= 0.85 (TOTAL: {len(unmatched_draft)}) ---")
    for idx, draft_title, best_score, best_toc_line in unmatched_draft:
        print(f"[{idx:02d}] {draft_title!r}")
        print(f"     best match: {best_toc_line!r} (score={best_score:.4f})")

    unmatched_toc = [l for l in toc_lines if l not in matched_toc]
    print(f"\n--- TOC LINES WITH NO DRAFT SEGMENT AT SCORE >= 0.85 (TOTAL: {len(unmatched_toc)}) ---")
    for l in unmatched_toc:
        print(f"     {l!r}")
    print()


if __name__ == "__main__":
    # Primary evaluation against the 63 TOC content entries (47 chapters + 9 parts + 1 divider + 6 appendices)
    run_comparison(TOC_ENTRIES_63, "63 Printed-TOC Content Entries")
    # Secondary evaluation including 'TABLE OF CONTENTS' page title
    run_comparison(TOC_LINES_64, "64 Printed-TOC Lines (including 'TABLE OF CONTENTS')")
