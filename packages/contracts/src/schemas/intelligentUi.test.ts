import test from "node:test";
import assert from "node:assert/strict";
import {
  GanttChartPayloadSchema,
  ArrayVisualizerPayloadSchema,
  ProcessLifecyclePayloadSchema,
  ExecutionPipelinePayloadSchema,
  ComparisonTablePayloadSchema,
  ChartVisualPayloadSchema,
  MermaidPayloadSchema,
  CompositePresentationPayloadSchema,
} from "./intelligentUi.js";

test("composite questionnaire blocks require a bounded set of unique answer choices", () => {
  const base = {
    type: "composite",
    title: "Choose a direction",
    blocks: [
      {
        kind: "questionnaire",
        question: "What matters most?",
        description: "Pick the priority that best fits your goal.",
        choices: ["Lower cost", "Higher performance"],
      },
    ],
  };
  assert.equal(CompositePresentationPayloadSchema.safeParse(base).success, true);
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [{ ...base.blocks[0], choices: ["Lower cost", "lower COST"] }],
    }).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...base,
      blocks: [{ ...base.blocks[0], choices: ["Only one answer"] }],
    }).success,
    false
  );
  assert.equal(CompositePresentationPayloadSchema.parse(base).blocks[0]?.kind, "questionnaire");
});

test("assumption tests require bounded evidence, observation, and uniquely identified steps", () => {
  const block = {
    kind: "assumption_test",
    title: "Test the onboarding assumption",
    assumption:
      "New users finish setup more often when the first session takes under five minutes.",
    basis: "Several users leave during setup, but the reason is not known.",
    experiment: "Offer a shortened setup flow to a small group of new users.",
    timebox: "One week or 20 users",
    observation: "Record eligible visits, completion, elapsed time, and support requests.",
    steps: [
      {
        id: "define",
        title: "Define the group",
        body: "Use one eligibility rule for all participants.",
      },
      {
        id: "review",
        title: "Review results",
        body: "Compare completion with the prior baseline.",
      },
    ],
    successCriteria: ["At least 16 of 20 users complete setup."],
    contraryEvidence: ["Fewer than 12 of 20 complete."],
    guardrails: ["Keep required consent and security steps."],
    nextDecision:
      "Consider a broader pilot only if the success criterion is met without a guardrail breach.",
  };
  const payload = (candidate: unknown) => ({
    type: "composite",
    title: "Plan a small experiment",
    blocks: [candidate],
  });
  assert.equal(CompositePresentationPayloadSchema.safeParse(payload(block)).success, true);
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, observation: undefined }))
      .success,
    false
  );
  for (const field of ["successCriteria", "contraryEvidence"] as const) {
    assert.equal(
      CompositePresentationPayloadSchema.safeParse(payload({ ...block, [field]: [] })).success,
      false
    );
  }
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, steps: [block.steps[0], { ...block.steps[1], id: "define" }] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, extra: "rejected" })).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, title: "t".repeat(161) }))
      .success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, observation: "o".repeat(301) })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, steps: [{ ...block.steps[0], id: "x".repeat(65) }, block.steps[1]] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, steps: [block.steps[0]] }))
      .success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, guardrails: Array.from({ length: 5 }, () => "A safeguard.") })
    ).success,
    false
  );
});

test("project health blocks enforce bounded fields, signal requirements, and collection-local IDs", () => {
  const block = {
    kind: "project_health",
    title: "Project health check",
    overallSignal: "insufficient_information",
    summary: "Current details show a blocker and one possible schedule risk.",
    milestones: [
      {
        id: "prototype",
        title: "Prototype review",
        reportedStatus: "in_progress",
        targetDateText: "Week of 12 May",
        note: "Design sign-off is pending.",
      },
    ],
    blockers: [
      { id: "access", title: "Test access", basis: "The test account has not been provisioned." },
    ],
    potentialRisks: [
      {
        id: "handoff",
        title: "Handoff delay",
        basis: "The integration owner is not confirmed.",
        mitigation: "Confirm an owner at the next review.",
      },
    ],
    unknowns: ["Is the target week fixed?"] as string[],
  };
  const payload = (candidate: unknown) => ({
    type: "composite",
    title: "Review",
    blocks: [candidate],
  });
  assert.equal(CompositePresentationPayloadSchema.safeParse(payload(block)).success, true);
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        potentialRisks: [
          { ...block.potentialRisks[0], likelihood: "low", impact: "medium", urgency: "high" },
        ],
      })
    ).success,
    true
  );
  for (const field of ["likelihood", "impact", "urgency"] as const) {
    assert.equal(
      CompositePresentationPayloadSchema.safeParse(
        payload({
          ...block,
          potentialRisks: [{ ...block.potentialRisks[0], [field]: "certain" }],
        })
      ).success,
      false
    );
  }
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        potentialRisks: [{ ...block.potentialRisks[0], confidence: "high" }],
      })
    ).success,
    false
  );
  for (const overallSignal of [
    "no_reported_concern",
    "attention",
    "blocked",
    "insufficient_information",
  ]) {
    const candidate = {
      ...block,
      overallSignal,
      blockers: overallSignal === "blocked" ? block.blockers : [],
      potentialRisks: overallSignal === "no_reported_concern" ? [] : block.potentialRisks,
    };
    assert.equal(CompositePresentationPayloadSchema.safeParse(payload(candidate)).success, true);
  }
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, overallSignal: "blocked", blockers: [] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, overallSignal: "no_reported_concern" })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, overallSignal: "attention", potentialRisks: [] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, unknowns: [] })).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        milestones: [block.milestones[0], { ...block.milestones[0], title: "Duplicate" }],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, milestones: [{ ...block.milestones[0], reportedStatus: "late" }] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        milestones: [{ ...block.milestones[0], targetDateText: "d".repeat(65) }],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, potentialRisks: [{ ...block.potentialRisks[0], severity: "high" }] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, title: "t".repeat(161) }))
      .success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, unknowns: ["u".repeat(241)] }))
      .success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        blockers: Array.from({ length: 9 }, (_, index) => ({
          id: `b${index}`,
          title: "Blocker",
          basis: "Reported.",
        })),
      })
    ).success,
    false
  );
});

test("intelligence activity blocks preserve source order data and reject malformed entries", () => {
  const block = {
    kind: "intelligence_activity",
    title: "Recent intelligence",
    entries: [
      {
        id: "analysis",
        category: "analysis",
        summary: "A review was completed.",
        dateText: "Nov 28",
      },
      { id: "assumption", category: "assumption_change", summary: "Capacity changed." },
      { id: "recommendation", category: "recommendation", summary: "Keep the launch scope small." },
    ],
  };
  const payload = (candidate: unknown) => ({
    type: "composite",
    title: "Activity",
    blocks: [candidate],
  });
  assert.equal(CompositePresentationPayloadSchema.safeParse(payload(block)).success, true);
  const changed = {
    id: "budget-change",
    category: "plan_change",
    summary: "The launch budget changed.",
    change: {
      label: "Launch budget",
      before: "$24,000",
      after: "$27,500",
      reason: "Supplier quote confirmed.",
    },
  };
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, entries: [changed] })).success,
    true
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        entries: [{ id: "bad-change", category: "plan_change", summary: "Changed." }],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, entries: [{ ...block.entries[0], change: changed.change }] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, entries: [{ ...block.entries[0], category: "tool" }] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        entries: [
          { ...block.entries[0], id: "duplicate" },
          { ...block.entries[1], id: "duplicate" },
        ],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, entries: [{ ...block.entries[0], dateText: "x".repeat(65) }] })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(payload({ ...block, entries: [] })).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({ ...block, entries: [{ ...block.entries[0], timestamp: "invented" }] })
    ).success,
    false
  );
});

test("decision guides require unique IDs and complete per-choice option effects", () => {
  const guide = {
    type: "composite",
    title: "Choose a project plan",
    blocks: [
      {
        kind: "decision_guide",
        title: "Project planning guide",
        options: [
          { id: "steady", title: "Steady delivery", summary: "Keep capacity predictable." },
          {
            id: "fast",
            title: "Faster delivery",
            summary: "Add capacity to shorten the schedule.",
          },
        ],
        questions: [
          {
            id: "deadline",
            question: "How soon must this ship?",
            description: "Choose the closest target.",
            choices: [
              {
                id: "flexible",
                label: "Flexible",
                effects: [
                  { optionId: "steady", impact: "supports", text: "Fits a steady pace." },
                  {
                    optionId: "fast",
                    impact: "tradeoff",
                    text: "Extra capacity may be unnecessary.",
                  },
                ],
              },
              {
                id: "fixed",
                label: "Fixed date",
                effects: [
                  { optionId: "steady", impact: "tradeoff", text: "Could miss the date." },
                  {
                    optionId: "fast",
                    impact: "supports",
                    text: "More capacity can protect the date.",
                  },
                ],
              },
            ],
          },
          {
            id: "capacity",
            question: "Can the team add capacity?",
            choices: [
              {
                id: "no",
                label: "No",
                effects: [
                  { optionId: "steady", impact: "supports", text: "Uses the current team." },
                  { optionId: "fast", impact: "tradeoff", text: "Needs additional people." },
                ],
              },
              {
                id: "yes",
                label: "Yes",
                effects: [
                  { optionId: "steady", impact: "tradeoff", text: "May leave time unused." },
                  { optionId: "fast", impact: "supports", text: "Can shorten the timeline." },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  assert.equal(CompositePresentationPayloadSchema.safeParse(guide).success, true);
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...guide,
      blocks: [
        {
          ...guide.blocks[0]!,
          options: [
            {
              ...guide.blocks[0]!.options[0]!,
              benefits: ["Focused ownership."],
              costs: ["Staff time."],
              downsides: ["Less buffer."],
            },
            guide.blocks[0]!.options[1]!,
          ],
        },
      ],
    }).success,
    true
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse({
      ...guide,
      blocks: [
        {
          ...guide.blocks[0]!,
          options: [
            { ...guide.blocks[0]!.options[0]!, benefits: ["a", "b", "c", "d", "e"] },
            guide.blocks[0]!.options[1]!,
          ],
        },
      ],
    }).success,
    false
  );

  const block = guide.blocks[0]!;
  const firstQuestion = block.questions[0]!;
  const secondQuestion = block.questions[1]!;
  const firstChoice = firstQuestion.choices[0]!;
  const secondChoice = firstQuestion.choices[1]!;
  const firstOption = block.options[0]!;
  const secondOption = block.options[1]!;
  const invalidCases = [
    { ...block, options: [firstOption] },
    { ...block, options: [firstOption, { ...secondOption, id: firstOption.id }] },
    { ...block, questions: [firstQuestion] },
    {
      ...block,
      questions: [{ ...firstQuestion, id: secondQuestion.id }, secondQuestion],
    },
    {
      ...block,
      questions: [
        {
          ...firstQuestion,
          choices: [firstChoice, { ...secondChoice, id: firstChoice.id }],
        },
        secondQuestion,
      ],
    },
    {
      ...block,
      questions: [
        {
          ...firstQuestion,
          choices: [
            {
              ...firstChoice,
              effects: [
                firstChoice.effects[0]!,
                { ...firstChoice.effects[1]!, optionId: "missing" },
              ],
            },
            secondChoice,
          ],
        },
        secondQuestion,
      ],
    },
    {
      ...block,
      questions: [
        {
          ...firstQuestion,
          choices: [{ ...firstChoice, effects: [firstChoice.effects[0]!] }, secondChoice],
        },
        secondQuestion,
      ],
    },
    { ...block, unexpected: true },
    {
      ...block,
      options: [{ ...firstOption, summary: "   " }, secondOption],
    },
  ];
  for (const invalidGuide of invalidCases) {
    assert.equal(
      CompositePresentationPayloadSchema.safeParse({
        type: "composite",
        title: "Choose a project plan",
        blocks: [invalidGuide],
      }).success,
      false
    );
  }
});

test("composite plans accept only bounded step data and reject model-selected actions", () => {
  const valid = CompositePresentationPayloadSchema.safeParse({
    type: "composite",
    title: "A short plan",
    blocks: [{ kind: "plan", steps: [{ title: "Start", body: "Begin here." }] }],
  });
  assert.equal(valid.success, true);

  const withAction = CompositePresentationPayloadSchema.safeParse({
    type: "composite",
    title: "A short plan",
    blocks: [
      { kind: "plan", steps: [{ title: "Start", body: "Begin here." }], action: "run-code" },
    ],
  });
  assert.equal(withAction.success, false);

  const withStepAction = CompositePresentationPayloadSchema.safeParse({
    type: "composite",
    title: "A short plan",
    blocks: [
      { kind: "plan", steps: [{ title: "Start", body: "Begin here.", action: "run-code" }] },
    ],
  });
  assert.equal(withStepAction.success, false);
});

test("GanttChartPayloadSchema: validates boundaries and structural rules", () => {
  // Empty processes array rejected
  const emptyRes = GanttChartPayloadSchema.safeParse({ type: "gantt", processes: [] });
  assert.equal(emptyRes.success, false);

  // Interval ending before starting rejected
  const invertedRes = GanttChartPayloadSchema.safeParse({
    type: "gantt",
    processes: [{ id: "P1", label: "Process 1", start: 10, end: 5, duration: 5 }],
  });
  assert.equal(invertedRes.success, false);

  // Negative duration rejected
  const negDuration = GanttChartPayloadSchema.safeParse({
    type: "gantt",
    processes: [{ id: "P1", label: "Process 1", start: 0, end: 5, duration: -5 }],
  });
  assert.equal(negDuration.success, false);

  // Non-finite numbers (NaN, Infinity) rejected
  const nanRes = GanttChartPayloadSchema.safeParse({
    type: "gantt",
    processes: [{ id: "P1", label: "Process 1", start: NaN, end: 5, duration: 5 }],
  });
  assert.equal(nanRes.success, false);

  // String length bound (title > 500 chars) rejected
  const longTitleRes = GanttChartPayloadSchema.safeParse({
    type: "gantt",
    title: "A".repeat(501),
    processes: [{ id: "P1", label: "Process 1", start: 0, end: 5, duration: 5 }],
  });
  assert.equal(longTitleRes.success, false);

  // Duplicate table ID rejected
  const dupTableRes = GanttChartPayloadSchema.safeParse({
    type: "gantt",
    processes: [{ id: "P1", label: "Process 1", start: 0, end: 5, duration: 5 }],
    table: [
      { id: "P1", burstTime: 5, completionTime: 5, turnaroundTime: 5, waitingTime: 0 },
      { id: "P1", burstTime: 5, completionTime: 5, turnaroundTime: 5, waitingTime: 0 },
    ],
  });
  assert.equal(dupTableRes.success, false);

  // Valid gantt payload passes
  const validRes = GanttChartPayloadSchema.safeParse({
    type: "gantt",
    title: "FCFS Schedule",
    algorithm: "First Come First Served",
    timeUnit: "ms",
    processes: [{ id: "P1", label: "Process 1", start: 0, end: 5, duration: 5 }],
    metrics: { averageWaitingTime: 0, averageTurnaroundTime: 5, totalExecutionTime: 5 },
  });
  assert.equal(validRes.success, true);
});

test("ArrayVisualizerPayloadSchema: validates boundaries and not-found index rules", () => {
  // Empty array rejected
  const emptyArrRes = ArrayVisualizerPayloadSchema.safeParse({
    type: "array_visualization",
    array: [],
  });
  assert.equal(emptyArrRes.success, false);

  // Negative result index rejected when found=true
  const negFoundRes = ArrayVisualizerPayloadSchema.safeParse({
    type: "array_visualization",
    array: [10, 20, 30],
    result: {
      found: true,
      index: -1,
      totalComparisons: 1,
      timeComplexity: "O(1)",
      spaceComplexity: "O(1)",
    },
  });
  assert.equal(negFoundRes.success, false);

  // Index = -1 allowed when found=false (canonical sentinel for element not found)
  const notFoundSentinelRes = ArrayVisualizerPayloadSchema.safeParse({
    type: "array_visualization",
    array: [10, 20, 30],
    result: {
      found: false,
      index: -1,
      totalComparisons: 2,
      timeComplexity: "O(log n)",
      spaceComplexity: "O(1)",
    },
  });
  assert.equal(notFoundSentinelRes.success, true);

  // Index out of bounds (>= array.length) rejected
  const oobRes = ArrayVisualizerPayloadSchema.safeParse({
    type: "array_visualization",
    array: [10, 20, 30],
    result: {
      found: true,
      index: 3,
      totalComparisons: 2,
      timeComplexity: "O(log n)",
      spaceComplexity: "O(1)",
    },
  });
  assert.equal(oobRes.success, false);

  // Found=true without index rejected
  const missingIndexRes = ArrayVisualizerPayloadSchema.safeParse({
    type: "array_visualization",
    array: [10, 20, 30],
    result: {
      found: true,
      totalComparisons: 2,
      timeComplexity: "O(log n)",
      spaceComplexity: "O(1)",
    },
  });
  assert.equal(missingIndexRes.success, false);

  // Low > high rejected in active search range
  const invertedRangeRes = ArrayVisualizerPayloadSchema.safeParse({
    type: "array_visualization",
    array: [10, 20, 30],
    steps: [{ step: 1, low: 2, high: 1, action: "examine", explanation: "Invalid range" }],
  });
  assert.equal(invertedRangeRes.success, false);
});

test("ProcessLifecyclePayloadSchema: enforces unique state IDs and array limits", () => {
  // Empty states rejected
  const emptyRes = ProcessLifecyclePayloadSchema.safeParse({
    type: "process_lifecycle",
    states: [],
  });
  assert.equal(emptyRes.success, false);

  // Duplicate state IDs (case-insensitive) rejected
  const dupStateRes = ProcessLifecyclePayloadSchema.safeParse({
    type: "process_lifecycle",
    states: [
      {
        id: "Running",
        name: "Running",
        shortDesc: "Active",
        detailedExplanation: "On CPU",
        transitionsTo: [],
      },
      {
        id: "running",
        name: "Running",
        shortDesc: "Active",
        detailedExplanation: "On CPU",
        transitionsTo: [],
      },
    ],
  });
  assert.equal(dupStateRes.success, false);

  // Valid states pass
  const validRes = ProcessLifecyclePayloadSchema.safeParse({
    type: "process_lifecycle",
    title: "Unix Process States",
    states: [
      {
        id: "ready",
        name: "Ready",
        shortDesc: "Waiting for CPU",
        detailedExplanation: "In ready queue awaiting scheduler dispatch",
        transitionsTo: [{ targetStateId: "running", eventLabel: "Scheduler dispatch" }],
      },
      {
        id: "running",
        name: "Running",
        shortDesc: "Executing on CPU",
        detailedExplanation: "Currently assigned to a core",
        transitionsTo: [{ targetStateId: "ready", eventLabel: "Time slice expired" }],
      },
    ],
  });
  assert.equal(validRes.success, true);
});

test("ExecutionPipelinePayloadSchema: validates stages and nonEmpty constraints", () => {
  // Empty stages rejected
  const emptyRes = ExecutionPipelinePayloadSchema.safeParse({
    type: "execution_pipeline",
    title: "Python VM",
    technology: "CPython",
    stages: [],
  });
  assert.equal(emptyRes.success, false);

  // Whitespace-only title rejected
  const emptyTitleRes = ExecutionPipelinePayloadSchema.safeParse({
    type: "execution_pipeline",
    title: "   ",
    technology: "CPython",
    stages: [
      { id: "s1", title: "Parse", description: "Parser", internalMechanism: "Grammar rules" },
    ],
  });
  assert.equal(emptyTitleRes.success, false);

  // Valid pipeline passes
  const validRes = ExecutionPipelinePayloadSchema.safeParse({
    type: "execution_pipeline",
    title: "V8 JS Engine",
    technology: "JavaScript (V8)",
    stages: [
      {
        id: "ignition",
        title: "Ignition Interpreter",
        description: "Bytecode generation",
        internalMechanism: "Register machine",
      },
      {
        id: "turbofan",
        title: "TurboFan JIT",
        description: "Optimization",
        internalMechanism: "Sea of Nodes IR",
      },
    ],
  });
  assert.equal(validRes.success, true);
});

test("ComparisonTablePayloadSchema: accepts booleans and finite numbers, rejects duplicates and NaNs", () => {
  // Duplicate column keys rejected
  const dupColRes = ComparisonTablePayloadSchema.safeParse({
    type: "comparison_table",
    columns: [
      { key: "speed", header: "Speed" },
      { key: "speed", header: "Access Speed" },
    ],
    rows: [{ criterion: "Memory", speed: "Fast" }],
  });
  assert.equal(dupColRes.success, false);

  // NaN values in row cells rejected
  const nanRowRes = ComparisonTablePayloadSchema.safeParse({
    type: "comparison_table",
    columns: [{ key: "latency", header: "Latency (ns)" }],
    rows: [{ criterion: "SRAM", latency: NaN }],
  });
  assert.equal(nanRowRes.success, false);

  // Boolean and string cell values accepted
  const validRes = ComparisonTablePayloadSchema.safeParse({
    type: "comparison_table",
    title: "Database Feature Matrix",
    columns: [
      { key: "acid", header: "ACID Compliant", isPrimary: true },
      { key: "clustering", header: "Native Clustering" },
      { key: "throughput", header: "Throughput (QPS)" },
    ],
    rows: [
      { criterion: "PostgreSQL", acid: true, clustering: false, throughput: 25000 },
      { criterion: "Cassandra", acid: false, clustering: true, throughput: 100000 },
    ],
  });
  assert.equal(validRes.success, true);
});

test("ChartVisualPayloadSchema: rejects negative slices on polar charts and enforces scatter coordinates", () => {
  // Scatter missing xValues rejected
  const scatterMissingX = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "scatter",
    series: [{ label: "Points", values: [1, 2, 3] }],
  });
  assert.equal(scatterMissingX.success, false);

  // Scatter mismatched coordinate counts rejected
  const scatterMismatched = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "scatter",
    series: [{ label: "Points", values: [1, 2, 3], xValues: [1, 2] }],
  });
  assert.equal(scatterMismatched.success, false);

  // Pie chart with negative value rejected
  const pieNegative = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "pie",
    series: [{ label: "Browser Share", values: [-10, 60, 50] }],
  });
  assert.equal(pieNegative.success, false);

  // Doughnut chart with negative value rejected
  const doughnutNegative = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "doughnut",
    series: [{ label: "Budget", values: [100, -20] }],
  });
  assert.equal(doughnutNegative.success, false);

  // Bar chart with negative value permitted (valid for deltas, temperature, profit/loss)
  const barNegative = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "bar",
    xAxisLabels: ["Q1", "Q2", "Q3", "Q4"],
    series: [{ label: "Quarterly Growth %", values: [5.2, -1.8, 3.4, -0.5] }],
  });
  assert.equal(barNegative.success, true);

  // Valid pie chart passes
  const validPie = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "pie",
    title: "Market Distribution",
    xAxisLabels: ["A", "B", "C"],
    series: [{ label: "Distribution", values: [40, 35, 25] }],
  });
  assert.equal(validPie.success, true);

  const invalidRadarDimensions = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "radar",
    series: [
      { label: "Current", values: [4, 7] },
      { label: "Target", values: [5, 8] },
    ],
  });
  assert.equal(invalidRadarDimensions.success, false);

  const mismatchedRadarAxes = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "radar",
    xAxisLabels: ["Quality", "Speed", "Cost"],
    series: [
      { label: "Current", values: [4, 7, 5] },
      { label: "Target", values: [5, 8, 6, 2] },
    ],
  });
  assert.equal(mismatchedRadarAxes.success, false);

  const validRadar = ChartVisualPayloadSchema.safeParse({
    type: "chart",
    chartType: "radar",
    xAxisLabels: ["Quality", "Speed", "Cost"],
    series: [
      { label: "Current", values: [4, 7, 5] },
      { label: "Target", values: [5, 8, 6] },
    ],
  });
  assert.equal(validRadar.success, true);
});

test("MermaidPayloadSchema: validates chart bounds and nonempty requirement", () => {
  // Empty diagram rejected
  const emptyRes = MermaidPayloadSchema.safeParse({ type: "mermaid", chart: "   " });
  assert.equal(emptyRes.success, false);

  // Valid diagram passes
  const validRes = MermaidPayloadSchema.safeParse({
    type: "mermaid",
    title: "Architecture Flow",
    chart: "graph TD\nA --> B",
  });
  assert.equal(validRes.success, true);
});

test("dependency explorers require bounded, explicit, acyclic prerequisite links", () => {
  const block = {
    kind: "dependency_explorer",
    title: "Delivery dependencies",
    nodes: [
      { id: "scope", title: "Confirm scope", type: "decision" },
      { id: "build", title: "Complete implementation", type: "task" },
      { id: "review", title: "Run acceptance review", type: "milestone" },
    ],
    dependencies: [
      {
        prerequisiteId: "scope",
        dependentId: "build",
        reason: "Implementation uses the agreed scope.",
      },
      { prerequisiteId: "build", dependentId: "review" },
    ],
  };
  const payload = (candidate: unknown) => ({
    type: "composite",
    title: "Plan dependencies",
    blocks: [candidate],
  });

  assert.equal(CompositePresentationPayloadSchema.safeParse(payload(block)).success, true);
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        dependencies: [{ prerequisiteId: "unknown", dependentId: "build" }],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        dependencies: [{ prerequisiteId: "build", dependentId: "build" }],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        dependencies: [
          { prerequisiteId: "scope", dependentId: "build" },
          { prerequisiteId: "build", dependentId: "scope" },
        ],
      })
    ).success,
    false
  );
  assert.equal(
    CompositePresentationPayloadSchema.safeParse(
      payload({
        ...block,
        dependencies: [block.dependencies[0], block.dependencies[0]],
      })
    ).success,
    false
  );
});
