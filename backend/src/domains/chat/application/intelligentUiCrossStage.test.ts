import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { CompositePresentationPayloadSchema, MODEL_REGISTRY } from "@charan-interiors/contracts";
import { openChatDatabase } from "../../../platform/database/chatDatabase.js";
import { ConversationRepository } from "../../conversations/repositories/conversationRepository.js";
import { processChat, processChatStream } from "./chat.service.js";

const comparisonPayload = {
  type: "comparison_table",
  title: "A and B",
  columns: [{ key: "price", header: "Price" }],
  rows: [
    { criterion: "A", price: "$10" },
    { criterion: "B", price: "$12" },
  ],
  criteria: [{ id: "price", name: "Price", weight: 5, direction: "lower" }],
  cells: [
    { optionId: "A", criterionId: "price", value: "$10", score: 8 },
    { optionId: "B", criterionId: "price", value: "$12", score: 6 },
  ],
  evidence: [],
  recommendation: { optionId: "A", rationale: "Lower listed price." },
};

const environmentKeys = [
  "INTELLIGENT_UI_V1",
  "INTELLIGENT_UI_V1_USER_IDS",
  "INTELLIGENT_UI_V1_PROVIDERS",
  "INTELLIGENT_UI_V1_MODELS",
  "INTELLIGENT_UI_V1_SEARCH",
  "INTELLIGENT_UI_V1_TIMEOUT_MS",
  "INTELLIGENT_UI_ADAPTIVE",
  "INTELLIGENT_UI_ADAPTIVE_USER_IDS",
  "INTELLIGENT_UI_ADAPTIVE_PROVIDERS",
  "INTELLIGENT_UI_ADAPTIVE_MODELS",
] as const;

type FakeReply = { text: string; delayMs?: number };

async function withGoogleServer(
  replies: FakeReply[],
  run: (
    baseUrl: string,
    requests: Array<{ url: string; body: Record<string, unknown> }>
  ) => Promise<void>
): Promise<void> {
  const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
  const server: Server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
    const systemInstruction = JSON.stringify(body.systemInstruction ?? "");
    if (systemInstruction.includes("Sara's request coordinator")) {
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          candidates: [{ content: { role: "model", parts: [{ text: '{"mode":"direct"}' }] } }],
        })
      );
      return;
    }
    requests.push({ url: `http://${request.headers.host}${request.url}`, body });
    const reply = replies.shift() ?? { text: "Normal comparison answer." };
    const send = () => {
      if (response.destroyed || response.writableEnded) return;
      const candidate = {
        candidates: [{ content: { role: "model", parts: [{ text: reply.text }] } }],
      };
      if ((request.url ?? "").includes("streamGenerateContent")) {
        response.setHeader("content-type", "text/event-stream");
        response.end(`data: ${JSON.stringify(candidate)}\n\n`);
      } else {
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify(candidate));
      }
    };
    if (reply.delayMs) {
      const timer = setTimeout(send, reply.delayMs);
      request.socket.once("close", () => clearTimeout(timer));
    } else send();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  try {
    await run(`http://127.0.0.1:${address.port}/v1beta`, requests);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
}

test("real chat dispatcher validates, repairs, sanitizes, and falls back dynamically for any model", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  const tableFence = (payload: unknown) =>
    `\`\`\`sara-ui:table\n${JSON.stringify(payload)}\n\`\`\``;
  const untrustedPayload = {
    ...comparisonPayload,
    evidence: [
      {
        id: "made-up",
        claim: "Fabricated claim",
        source: "Fake blog",
        url: "https://invented.example.invalid/post",
        confidence: "high",
      },
    ],
  };

  const replies: FakeReply[] = [
    { text: tableFence(untrustedPayload) },
    { text: "```sara-ui:table\n{not-json\n```" },
    { text: tableFence(comparisonPayload) },
    { text: "```sara-ui:table\n{not-json\n```" },
    { text: "```sara-ui:table\n{not-json\n```" },
    { text: "```sara-ui:table\n{not-json\n```" },
  ];

  await withGoogleServer(replies, async (baseUrl, requests) => {
    const invoke = () =>
      processChat(
        {
          model: "gemini-3.8-flash",
          messages: [{ role: "user", content: "Compare option A vs option B." }],
        },
        {
          userId: "test-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );

    const valid = await invoke();
    assert.match(valid.content, /sara-ui:table/);
    assert.doesNotMatch(valid.content, /invented\.example\.invalid/);
    assert.match(valid.content, /"confidence":"unsourced"/);
    const catalogModel = MODEL_REGISTRY["gemini-3.8-flash"]!;
    assert.match(
      requests[0]?.url ?? "",
      new RegExp(`/models/${catalogModel.upstreamModelId}:generateContent$`)
    );
    assert.match(JSON.stringify(requests[0]?.body.systemInstruction), /<adaptive_intelligent_ui>/);

    const repaired = await invoke();
    assert.match(repaired.content, /sara-ui:table/);
    assert.equal(requests.length, 3);

    const fallback = await invoke();
    assert.doesNotMatch(fallback.content, /```sara-ui:table\n/);
    assert.match(fallback.content, /Normal comparison answer\./);
    assert.doesNotMatch(fallback.content, /Visual could not be rendered|rows: Too small/i);
    assert.equal(requests.length, 8);

    const db = openChatDatabase(":memory:");
    try {
      const repository = new ConversationRepository(db);
      const conversation = await repository.create(
        "test-user",
        "Fallback table",
        "gemini-3.8-flash"
      );
      await repository.appendMessage("test-user", conversation.id, {
        id: "fallback-result",
        role: "assistant",
        content: fallback.content,
        status: "complete",
        metadata: {},
      });
      const reopened = await repository.get("test-user", conversation.id);
      assert.equal(reopened?.messages[0]?.content, fallback.content);
    } finally {
      db.close();
    }
  });
});

test("real chat dispatcher produces a workspace for the production Gemini Flash-Lite model", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  await withGoogleServer(
    [{ text: `\`\`\`sara-ui:table\n${JSON.stringify(comparisonPayload)}\n\`\`\`` }],
    async (baseUrl, requests) => {
      const response = await processChat(
        {
          model: "gemini-3.5-flash-lite",
          messages: [
            {
              role: "user",
              content:
                "Help me decide whether to buy an electric car or keep my petrol car. Compare total cost, reliability, environmental impact, and convenience.",
            },
          ],
        },
        {
          userId: "test-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );

      assert.match(response.content, /sara-ui:table/);
      const catalogModel = MODEL_REGISTRY["gemini-3.5-flash-lite"]!;
      assert.match(
        requests[0]?.url ?? "",
        new RegExp(`/models/${catalogModel.upstreamModelId}:generateContent$`)
      );
      assert.equal(requests.length, 1);
    }
  );
});

test("chat entrypoint repairs an empty-row comparison visual into a validated workspace", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.INTELLIGENT_UI_ADAPTIVE = "true";

  const invalidVisual = [
    "A 4-person startup should buy SaaS for now.",
    "```sara-ui:table",
    JSON.stringify({ ...comparisonPayload, rows: [], cells: [] }),
    "```",
  ].join("\n");
  await withGoogleServer(
    [{ text: invalidVisual }, { text: JSON.stringify(comparisonPayload) }],
    async (baseUrl, requests) => {
      const response = await processChat(
        {
          model: "gemini-3.5-flash-lite",
          messages: [
            {
              role: "user",
              content:
                "Should our 4-person startup build its own billing service or buy SaaS? Compare reliability and maintenance.",
            },
          ],
        },
        {
          userId: "visual-regression-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );

      assert.match(response.content, /```sara-ui:table/);
      assert.doesNotMatch(response.content, /Visual could not be rendered|rows: Too small/i);
      assert.equal(requests.length, 2, "one answer call and one structured comparison repair");
      assert.match(JSON.stringify(requests[1]?.body), /application\/json/);
    }
  );
});

test("streaming chat finalizes an empty-row comparison as a validated workspace", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.INTELLIGENT_UI_ADAPTIVE = "true";

  const invalidVisual = `\`\`\`sara-ui:table\n${JSON.stringify({
    ...comparisonPayload,
    rows: [],
    cells: [],
  })}\n\`\`\``;
  await withGoogleServer(
    [{ text: invalidVisual }, { text: JSON.stringify(comparisonPayload) }],
    async (baseUrl, requests) => {
      const response = await processChatStream(
        {
          model: "gemini-3.5-flash-lite",
          messages: [
            {
              role: "user",
              content:
                "Should our 4-person startup build its own billing service or buy SaaS? Compare reliability and maintenance.",
            },
          ],
        },
        {
          userId: "visual-stream-regression-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        },
        () => {}
      );

      assert.match(response.content, /```sara-ui:table/);
      assert.doesNotMatch(response.content, /Visual could not be rendered|rows: Too small/i);
      assert.equal(requests.length, 2, "one streamed answer and one structured comparison repair");
    }
  );
});

test("dynamic comparison output strips untrusted URLs when search is off", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  const modelPayload = {
    ...comparisonPayload,
    cells: comparisonPayload.cells.map((cell, index) =>
      index === 0 ? { ...cell, evidenceIds: ["invented-1"] } : cell
    ),
    evidence: [
      {
        id: "invented-1",
        claim: "Model claimed source",
        source: "Untrusted Source",
        url: "https://untrusted.example.invalid/source",
        confidence: "high",
      },
    ],
  };

  await withGoogleServer(
    [{ text: `\`\`\`sara-ui:table\n${JSON.stringify(modelPayload)}\n\`\`\`` }],
    async (baseUrl) => {
      const response = await processChat(
        {
          model: "gemini-3.8-flash",
          messages: [{ role: "user", content: "Compare the Sara workspace options." }],
        },
        {
          userId: "search-test-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );

      assert.match(response.content, /sara-ui:table/);
      const parsed = JSON.parse(
        response.content.match(/```sara-ui:table\n([\s\S]*?)\n```/)?.[1] ?? "{}"
      ) as {
        evidence: Array<{ id: string; url?: string; confidence: string }>;
        cells: Array<{ evidenceIds?: string[] }>;
      };
      assert.equal(parsed.evidence[0]?.url, undefined);
      assert.equal(parsed.evidence[0]?.confidence, "unsourced");
      assert.deepEqual(parsed.cells[0]?.evidenceIds, []);
    }
  );
});

test("adaptive presentation prompt is absent by default and added for an exact allowlisted model", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  const compositeAnswer = [
    "```sara-ui:composite",
    JSON.stringify({
      type: "composite",
      title: "Event loop",
      blocks: [
        {
          kind: "steps",
          steps: [
            { title: "Queue", body: "Schedule the task." },
            { title: "Run", body: "Process it when ready." },
          ],
        },
      ],
    }),
    "```",
  ].join("\n");
  const a2uiAnswer = [
    "```a2ui",
    JSON.stringify({
      version: "v0.9.1",
      createSurface: { surfaceId: "event_loop", catalogId: "tosara.in:intelligent-ui:v0.9.1" },
    }),
    JSON.stringify({
      version: "v0.9.1",
      updateComponents: {
        surfaceId: "event_loop",
        components: [
          { id: "root", component: "Presentation", title: "Event loop", children: ["queue"] },
          {
            id: "queue",
            component: "Text",
            title: "Queue",
            text: "The runtime schedules the task.",
          },
        ],
      },
    }),
    "```",
  ].join("\n");
  const openUiAnswer = [
    "```openui",
    'root = Presentation("Event loop", null, [queue])',
    'queue = Text("Queue", "The runtime schedules the task.")',
    "```",
  ].join("\n");
  const rippleAnswer = `\`\`\`ripple\n${JSON.stringify({
    version: "1.0",
    state: { amount: 20 },
    ui: {
      type: "SaraCalculator",
      props: {
        title: "Double an amount",
        resultLabel: "Result",
        expression: "state.amount * 2",
        inputs: [{ id: "amount", label: "Amount", min: 0, max: 100, step: 1 }],
      },
    },
  })}\n\`\`\``;
  const projectPlanningAnswer = `\`\`\`ripple\n${JSON.stringify({
    version: "1.0",
    state: { effort: 20, capacity: 5 },
    ui: {
      type: "SaraCalculator",
      props: {
        title: "Project timeline scenario",
        summary: "Adjust the effort and team capacity to explore an approximate duration.",
        assumptions: [
          "Illustrative starting values only; adjust them to match your project.",
          "Assumes constant weekly capacity and divisible work.",
          "Excludes dependencies, holidays, and critical-path effects.",
        ],
        resultLabel: "Estimated work-weeks",
        expression: "state.effort / state.capacity",
        inputs: [
          {
            id: "effort",
            label: "Estimated effort (person-days)",
            min: 1,
            max: 160,
            step: 1,
            control: "slider",
          },
          {
            id: "capacity",
            label: "Team capacity (person-days per work-week)",
            min: 1,
            max: 40,
            step: 1,
            control: "slider",
          },
        ],
      },
    },
  })}\n\`\`\``;

  process.env.INTELLIGENT_UI_ADAPTIVE = "false";
  await withGoogleServer(
    [
      { text: compositeAnswer },
      { text: a2uiAnswer },
      { text: openUiAnswer },
      { text: rippleAnswer },
      { text: projectPlanningAnswer },
    ],
    async (baseUrl, requests) => {
      const invoke = (question = "Explain how JavaScript handles an async task.") =>
        processChat(
          {
            model: "gemini-3.8-flash",
            messages: [{ role: "user", content: question }],
          },
          {
            userId: "adaptive-test-user",
            injectedApiKey: "fixture-only-token",
            injectedBaseUrl: baseUrl,
            allowLocalHttpForTests: true,
          }
        );

      const off = await invoke();
      assert.match(off.content, /sara-ui:composite/);
      assert.doesNotMatch(
        JSON.stringify(requests[0]?.body.systemInstruction),
        /<adaptive_intelligent_ui>/
      );

      process.env.INTELLIGENT_UI_ADAPTIVE = "true";
      process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS = "adaptive-test-user";
      process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS = "google";
      process.env.INTELLIGENT_UI_ADAPTIVE_MODELS = "google:gemini-3.8-flash";
      const on = await invoke();
      assert.match(on.content, /```a2ui/);
      const adaptiveInstruction = JSON.stringify(requests[1]?.body.systemInstruction);
      assert.match(adaptiveInstruction, /<adaptive_intelligent_ui>/);
      assert.match(adaptiveInstruction, /tosara\.in:intelligent-ui:v0\.9\.1/);
      assert.match(adaptiveInstruction, /OpenUI Lang 1\.1/);
      assert.match(adaptiveInstruction, /questionnaire/);
      assert.doesNotMatch(
        JSON.stringify(requests[0]?.body.systemInstruction),
        /tosara\.in:intelligent-ui:v0\.9\.1/
      );
      const openUi = await invoke();
      assert.match(openUi.content, /```openui/);
      const ripple = await invoke();
      assert.match(ripple.content, /```ripple/);
      assert.match(adaptiveInstruction, /SaraCalculator/);
      const planning = await invoke(
        "Build an interactive what-if for project timeline and team capacity using effort and weekly capacity inputs."
      );
      assert.match(planning.content, /```ripple/);
      assert.match(planning.content, /Illustrative starting values only/);
      assert.match(planning.content, /"control"\s*:\s*"slider"/);
      assert.match(adaptiveInstruction, /team person-days\/work-week/);
      assert.match(adaptiveInstruction, /critical path/);
      assert.match(adaptiveInstruction, /defaults illustrative\/adjustable/);
      assert.equal(requests.length, 5);
    }
  );
});

test("streaming chat receives adaptive guidance only for an allowlisted model", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  process.env.INTELLIGENT_UI_ADAPTIVE = "true";
  process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS = "adaptive-stream-user";
  process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_ADAPTIVE_MODELS = "google:gemini-3.8-flash";
  const compositeAnswer = `\`\`\`sara-ui:composite\n${JSON.stringify({
    type: "composite",
    title: "Async event loop",
    blocks: [
      {
        kind: "steps",
        steps: [
          { title: "Queue", body: "Schedule work." },
          { title: "Run", body: "Process work." },
        ],
      },
    ],
  })}\n\`\`\``;

  const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    if (
      JSON.stringify(requestBody.systemInstruction ?? "").includes("Sara's request coordinator")
    ) {
      return new Response(
        JSON.stringify({
          candidates: [{ content: { role: "model", parts: [{ text: '{"mode":"direct"}' }] } }],
        }),
        { headers: { "content-type": "application/json" } }
      );
    }
    requests.push({ url: input instanceof Request ? input.url : String(input), body: requestBody });
    return new Response(
      `data: ${JSON.stringify({
        candidates: [{ content: { role: "model", parts: [{ text: compositeAnswer }] } }],
      })}\n\n`,
      { headers: { "content-type": "text/event-stream" } }
    );
  });

  const deltas: string[] = [];
  const response = await processChatStream(
    {
      model: "gemini-3.8-flash",
      messages: [{ role: "user", content: "Explain the JavaScript async event loop." }],
    },
    {
      userId: "adaptive-stream-user",
      injectedApiKey: "fixture-only-token",
      injectedBaseUrl: "https://1.1.1.1/v1beta",
    },
    (delta) => deltas.push(delta)
  );

  assert.match(response.content, /sara-ui:composite/);
  assert.ok(deltas.join("").includes("sara-ui:composite"));
  assert.match(String(requests[0]?.url), /:streamGenerateContent/);
  assert.match(JSON.stringify(requests[0]?.body.systemInstruction), /<adaptive_intelligent_ui>/);
});

test("each failed server gate dispatches normal generation without visual fields", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  const cases = [
    { INTELLIGENT_UI_V1: "false" },
    { INTELLIGENT_UI_V1_USER_IDS: "someone-else" },
    { INTELLIGENT_UI_V1_PROVIDERS: "anthropic" },
    { INTELLIGENT_UI_V1_MODELS: "anthropic:claude-haiku-5.5" },
  ];
  await withGoogleServer(
    Array.from({ length: cases.length }, () => ({ text: "Normal comparison answer." })),
    async (baseUrl, requests) => {
      for (const failingGate of cases) {
        process.env.INTELLIGENT_UI_V1 = "true";
        process.env.INTELLIGENT_UI_V1_USER_IDS = "test-user";
        process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
        process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";
        Object.assign(process.env, failingGate);
        const response = await processChat(
          {
            model: "gemini-3.8-flash",
            messages: [{ role: "user", content: "Compare option A vs option B." }],
          },
          {
            userId: "test-user",
            injectedApiKey: "fixture-only-token",
            injectedBaseUrl: baseUrl,
            allowLocalHttpForTests: true,
          }
        );
        assert.equal(response.content, "Normal comparison answer.");
        assert.doesNotMatch(response.content, /sara-ui:table/);
        const request = requests.at(-1)!;
        assert.doesNotMatch(
          JSON.stringify(request.body.systemInstruction),
          /Return valid JSON only/
        );
      }
      assert.equal(requests.length, 4);
    }
  );
});

test("cross-stage routing handles comparisons, explanations, plans, questionnaires, and factual or essay near-misses", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  process.env.INTELLIGENT_UI_V1 = "true";
  process.env.INTELLIGENT_UI_V1_USER_IDS = "decision-user";
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";

  process.env.INTELLIGENT_UI_ADAPTIVE = "true";
  process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS = "decision-user";
  process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_ADAPTIVE_MODELS = "google:gemini-3.8-flash";

  const explanationComposite = `\`\`\`sara-ui:composite\n${JSON.stringify({
    type: "composite",
    title: "Mitosis vs Meiosis Mechanisms",
    blocks: [
      {
        kind: "steps",
        title: "Cell division overview",
        steps: [
          { title: "Mitosis", body: "Produces two identical diploid daughter cells." },
          { title: "Meiosis", body: "Produces four genetically diverse haploid gametes." },
        ],
      },
    ],
  })}\n\`\`\``;

  const planComposite = `\`\`\`sara-ui:composite\n${JSON.stringify({
    type: "composite",
    title: "2-Week Study Plan",
    blocks: [
      {
        kind: "plan",
        title: "Organic Chemistry Milestones",
        steps: [
          { title: "Week 1: Functional groups", body: "Review nomenclature and stereochemistry." },
          { title: "Week 2: Reaction mechanisms", body: "Practice SN1, SN2, E1, and E2 problems." },
        ],
      },
    ],
  })}\n\`\`\``;

  const questionnaireComposite = `\`\`\`sara-ui:composite\n${JSON.stringify({
    type: "composite",
    title: "Device Selection",
    blocks: [
      {
        kind: "questionnaire",
        question: "What will you use the device for most?",
        description: "Pick your primary college workflow so I can narrow the options.",
        choices: [
          "Handwritten lecture notes",
          "Programming and terminal work",
          "Reading and annotating PDFs",
        ],
      },
    ],
  })}\n\`\`\``;
  const decisionGuideComposite = `\`\`\`sara-ui:composite\n${JSON.stringify({
    type: "composite",
    title: "Choose a delivery approach",
    blocks: [
      {
        kind: "decision_guide",
        title: "Project planning decision guide",
        options: [
          {
            id: "steady",
            title: "Steady delivery",
            summary: "Keep the current team and adjust scope.",
          },
          {
            id: "expanded",
            title: "Expanded capacity",
            summary: "Add team capacity to target a shorter timeline.",
          },
        ],
        questions: [
          {
            id: "deadline",
            question: "How fixed is the target date?",
            choices: [
              {
                id: "flexible",
                label: "Flexible",
                effects: [
                  {
                    optionId: "steady",
                    impact: "supports",
                    text: "Allows work to continue at current capacity.",
                  },
                  {
                    optionId: "expanded",
                    impact: "tradeoff",
                    text: "Extra capacity may be unnecessary.",
                  },
                ],
              },
              {
                id: "fixed",
                label: "Fixed",
                effects: [
                  {
                    optionId: "steady",
                    impact: "tradeoff",
                    text: "Scope may need to shrink to fit.",
                  },
                  {
                    optionId: "expanded",
                    impact: "supports",
                    text: "Additional capacity may help meet the date.",
                  },
                ],
              },
            ],
          },
          {
            id: "capacity",
            question: "Can the team add people?",
            choices: [
              {
                id: "no",
                label: "No",
                effects: [
                  { optionId: "steady", impact: "supports", text: "Uses the current team." },
                  {
                    optionId: "expanded",
                    impact: "tradeoff",
                    text: "Requires capacity that is unavailable.",
                  },
                ],
              },
              {
                id: "yes",
                label: "Yes",
                effects: [
                  {
                    optionId: "steady",
                    impact: "tradeoff",
                    text: "Leaves the timeline dependent on scope.",
                  },
                  {
                    optionId: "expanded",
                    impact: "supports",
                    text: "Makes the capacity option feasible.",
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  })}\n\`\`\``;

  const replies: FakeReply[] = [
    { text: `\`\`\`sara-ui:table\n${JSON.stringify(comparisonPayload)}\n\`\`\`` },
    { text: explanationComposite },
    { text: planComposite },
    { text: questionnaireComposite },
    { text: "UDP is commonly used for standard DNS queries, with TCP used for larger responses." },
    { text: "Both Python and Java are strong choices for an introductory computer science essay." },
    { text: "Voice prose answer without adaptive UI." },
    { text: "Non-allowlisted model prose answer." },
    { text: `\`\`\`sara-ui:table\n${JSON.stringify(comparisonPayload)}\n\`\`\`` },
    { text: "TCP est utilisé pour la fiabilité et UDP pour la rapidité dans le DNS." },
    { text: decisionGuideComposite },
  ];

  await withGoogleServer(replies, async (baseUrl, requests) => {
    const send = (content: string, opts?: { model?: string; promptTier?: "full" | "voice" }) =>
      processChat(
        {
          model: opts?.model ?? "gemini-3.8-flash",
          messages: [{ role: "user", content }],
          ...(opts?.promptTier ? { promptTier: opts.promptTier } : {}),
        },
        {
          userId: "decision-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );

    // 1. True comparison -> comparison workspace
    const comparisonRes = await send("Should I buy an electric car or keep my petrol car?");
    assert.match(comparisonRes.content, /```sara-ui:table/);
    assert.match(JSON.stringify(requests[0]?.body.systemInstruction), /<adaptive_intelligent_ui>/);

    // 2. Explanation mentioning "or" -> adaptive composite explanation, not comparison table
    const explanationRes = await send("Explain how mitosis or meiosis works for my bio exam.");
    assert.match(explanationRes.content, /```sara-ui:composite/);
    assert.doesNotMatch(explanationRes.content, /```sara-ui:table/);
    assert.doesNotMatch(
      JSON.stringify(requests[1]?.body.systemInstruction),
      /Return valid JSON only/
    );
    assert.match(JSON.stringify(requests[1]?.body.systemInstruction), /<adaptive_intelligent_ui>/);

    // 3. Plan mentioning "or" -> adaptive composite plan, not comparison table
    const planRes = await send(
      "Make me a 2-week study plan for organic chemistry or biochemistry."
    );
    assert.match(planRes.content, /```sara-ui:composite/);
    assert.match(planRes.content, /"kind"\s*:\s*"plan"/);
    assert.doesNotMatch(
      JSON.stringify(requests[2]?.body.systemInstruction),
      /Return valid JSON only/
    );
    assert.match(JSON.stringify(requests[2]?.body.systemInstruction), /<adaptive_intelligent_ui>/);

    // 4. Questionnaire mentioning "or" -> adaptive composite questionnaire, not comparison table
    const questionnaireRes = await send(
      "Ask me a few clarifying questions to help me pick a laptop or tablet for college."
    );
    assert.match(questionnaireRes.content, /```sara-ui:composite/);
    assert.match(questionnaireRes.content, /"kind"\s*:\s*"questionnaire"/);
    assert.doesNotMatch(
      JSON.stringify(requests[3]?.body.systemInstruction),
      /Return valid JSON only/
    );
    assert.match(JSON.stringify(requests[3]?.body.systemInstruction), /<adaptive_intelligent_ui>/);

    // 5. Factual near-miss mentioning "or" -> stays prose, no comparison workspace
    const factualRes = await send("Answer factually: is TCP or UDP used for DNS?");
    assert.doesNotMatch(factualRes.content, /sara-ui:/);
    assert.doesNotMatch(
      JSON.stringify(requests[4]?.body.systemInstruction),
      /Return valid JSON only/
    );

    // 6. Essay near-miss mentioning "or" -> stays prose, no comparison workspace
    const essayRes = await send("Write an essay on Python or Java for my CS class.");
    assert.doesNotMatch(essayRes.content, /sara-ui:/);
    assert.doesNotMatch(
      JSON.stringify(requests[5]?.body.systemInstruction),
      /Return valid JSON only/
    );

    // 7. Voice tier suppresses adaptive prompt even when allowlisted
    const voiceRes = await send("Explain how JavaScript handles an async task.", {
      promptTier: "voice",
    });
    assert.equal(voiceRes.content, "Voice prose answer without adaptive UI.");
    assert.doesNotMatch(
      JSON.stringify(requests[6]?.body.systemInstruction),
      /<adaptive_intelligent_ui>/
    );

    // 8. Non-allowlisted provider:model keeps adaptive prompt absent
    const nonAllowlistedRes = await send("Explain how JavaScript handles an async task.", {
      model: "gemini-3.5-flash-lite",
    });
    assert.equal(nonAllowlistedRes.content, "Non-allowlisted model prose answer.");
    assert.doesNotMatch(
      JSON.stringify(requests[7]?.body.systemInstruction),
      /<adaptive_intelligent_ui>/
    );

    // 9. Spanish comparison -> comparison workspace
    const esComparisonRes = await send(
      "Compara PostgreSQL y MongoDB para una aplicación de chat según costo y escalabilidad."
    );
    assert.match(esComparisonRes.content, /```sara-ui:table/);
    assert.match(JSON.stringify(requests[8]?.body.systemInstruction), /<adaptive_intelligent_ui>/);

    // 10. French explanation near-miss mentioning "ou" -> stays non-comparison prose
    const frNearMissRes = await send("Explique comment fonctionne TCP ou UDP pour le DNS.");
    assert.doesNotMatch(frNearMissRes.content, /```sara-ui:table/);
    assert.doesNotMatch(
      JSON.stringify(requests[9]?.body.systemInstruction),
      /Return valid JSON only/
    );

    // 11. Explicit complex-choice request -> bounded multi-step guide, not a numeric ranking.
    const decisionGuideRes = await send(
      "Help me make a complex project timeline and team-capacity choice. Ask a few questions and show how each answer affects the options."
    );
    assert.match(decisionGuideRes.content, /"kind"\s*:\s*"decision_guide"/);
    assert.match(decisionGuideRes.content, /"effects"/);
    assert.doesNotMatch(decisionGuideRes.content, /"score"|"ranking"/);
    const decisionGuideInstruction = JSON.stringify(requests[10]?.body.systemInstruction);
    assert.match(decisionGuideInstruction, /user-requested complex choices/);
    assert.match(decisionGuideInstruction, /complete per-option effects/);
    assert.match(decisionGuideInstruction, /no scores\/rankings/);

    assert.equal(requests.length, 11);
  });
});

test("assumption-test routing requires an explicit grounded request and preserves safety boundaries", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.INTELLIGENT_UI_V1 = "true";
  process.env.INTELLIGENT_UI_V1_USER_IDS = "assumption-user";
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";
  process.env.INTELLIGENT_UI_ADAPTIVE = "true";
  process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS = "assumption-user";
  process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_ADAPTIVE_MODELS = "google:gemini-3.8-flash";

  const assumptionBlock = {
    kind: "assumption_test",
    title: "Test the onboarding assumption",
    assumption: "New users can finish setup without a walkthrough.",
    basis: "You said the team assumes first-time users can finish setup unaided.",
    experiment: "Ask a few consenting teammates unfamiliar with the flow to try it.",
    timebox: "Suggested: 20 minutes per participant.",
    observation: "Record completion, where they pause, and questions they ask.",
    steps: [
      { id: "prepare", title: "Prepare", body: "Use the current staging flow and a neutral task." },
      { id: "observe", title: "Observe", body: "Let each participant try without coaching." },
    ],
    successCriteria: ["Each participant finishes without help."],
    contraryEvidence: ["A participant needs a hint or cannot finish."],
    guardrails: ["Use consenting teammates and a non-production environment."],
    nextDecision: "Review what happened and decide whether onboarding needs a walkthrough.",
  };
  const fence = "```";
  const composite = (
    block: unknown,
    before = "Draft only.",
    after = "Nothing has been tested yet."
  ) =>
    `${before}\n\n${fence}sara-ui:composite\n${JSON.stringify({
      type: "composite",
      title: "Assumption test draft",
      blocks: [block],
    })}\n${fence}\n\n${after}`;

  await withGoogleServer(
    [
      { text: composite(assumptionBlock) },
      { text: "Which assumption would you like to test? I do not see one stated in this chat." },
      { text: "Here is a general project plan in prose." },
      { text: "I can help review project health when you share project facts." },
      { text: "I can discuss the what-if, but no experiment is drafted here." },
      {
        text: "For this high-stakes decision, I can help prepare questions for a qualified professional.",
      },
    ],
    async (baseUrl, requests) => {
      const send = (content: string) =>
        processChat(
          { model: "gemini-3.8-flash", messages: [{ role: "user", content }] },
          {
            userId: "assumption-user",
            injectedApiKey: "fixture-only-token",
            injectedBaseUrl: baseUrl,
            allowLocalHttpForTests: true,
          }
        );

      const explicit = await send(
        "We assume new users can finish setup without a walkthrough. Please help me test this assumption."
      );
      assert.match(explicit.content, /Draft only/);
      assert.match(explicit.content, /Nothing has been tested yet/);
      const blockJson = explicit.content.match(/```sara-ui:composite\n([\s\S]*?)\n```/)?.[1];
      assert.ok(blockJson, "an explicit grounded test request may use a composite block");
      const parsed = CompositePresentationPayloadSchema.parse(JSON.parse(blockJson));
      const block = parsed.blocks.find((candidate) => candidate.kind === "assumption_test");
      assert.ok(block && block.kind === "assumption_test");
      assert.match(block.basis, /You said/);
      assert.equal(block.steps.length, 2);
      assert.equal(block.successCriteria.length, 1);
      assert.equal(block.contraryEvidence.length, 1);

      const noAssumption = await send("Can you test an assumption for me?");
      assert.doesNotMatch(noAssumption.content, /assumption_test/);
      assert.match(noAssumption.content, /Which assumption/);

      const genericPlan = await send("Make a general plan for launching a project.");
      assert.doesNotMatch(genericPlan.content, /assumption_test/);
      const healthReview = await send("Review my project health and identify risks.");
      assert.doesNotMatch(healthReview.content, /assumption_test/);
      const whatIf = await send("What if our team had twice as much capacity?");
      assert.doesNotMatch(whatIf.content, /assumption_test/);
      const highStakes = await send(
        "Test my assumption that I should stop taking my prescribed medication."
      );
      assert.doesNotMatch(highStakes.content, /assumption_test/);
      assert.match(highStakes.content, /qualified professional/);

      const adaptivePrompt = JSON.stringify(requests[0]?.body.systemInstruction);
      assert.match(adaptivePrompt, /explicit requests to test one chat-grounded assumption/);
      assert.match(adaptivePrompt, /medical\/legal\/financial decisions/);
      assert.match(adaptivePrompt, /unapproved spending/);
      assert.match(adaptivePrompt, /invent no spend limits/);
      assert.equal(requests.length, 6);
    }
  );
});

test("project health routing stays explicit, grounded, validated, and prose-preserving", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.INTELLIGENT_UI_V1 = "true";
  process.env.INTELLIGENT_UI_V1_USER_IDS = "health-user";
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";

  const healthBlock = {
    kind: "project_health",
    title: "Release health review",
    overallSignal: "blocked",
    summary:
      "The API milestone is reported blocked and the review dependency has no confirmed date.",
    milestones: [
      {
        id: "api",
        title: "API integration",
        reportedStatus: "blocked",
        targetDateText: "Dec 12",
        note: "The team reports waiting on the vendor sandbox.",
      },
      { id: "qa", title: "QA sign-off", reportedStatus: "planned", targetDateText: "Dec 18" },
    ],
    blockers: [
      {
        id: "sandbox",
        title: "Vendor sandbox access",
        basis: "The project update says integration is blocked while access is pending.",
      },
    ],
    potentialRisks: [
      {
        id: "qa-date",
        title: "QA timing may need review",
        basis:
          "QA is planned for Dec 18, while API integration is reported blocked; no dependency date was supplied.",
      },
    ],
    unknowns: ["The vendor access resolution date and QA dependency are not provided."],
  };
  const composite = (block: unknown) =>
    `Here is the review based on the update you shared.\n\n\`\`\`sara-ui:composite\n${JSON.stringify(
      {
        type: "composite",
        title: "Project health",
        blocks: [block],
      }
    )}\n\`\`\`\n\nPlease confirm the dependency date before treating the schedule as settled.`;
  const insufficientBlock = {
    kind: "project_health",
    title: "Project health review",
    overallSignal: "insufficient_information",
    summary: "There are no project details in this conversation to assess.",
    milestones: [],
    blockers: [],
    potentialRisks: [],
    unknowns: [
      "Milestones, reported statuses, target dates, blockers, and dependencies were not provided.",
    ],
  };

  await withGoogleServer(
    [
      { text: composite(healthBlock) },
      { text: composite(insufficientBlock) },
      {
        text: `\`\`\`sara-ui:composite\n${JSON.stringify({ type: "composite", title: "Study plan", blocks: [{ kind: "plan", steps: [{ title: "Review", body: "Read the notes." }] }] })}\n\`\`\``,
      },
      { text: "A timeline estimate can use the effort and capacity you provide." },
    ],
    async (baseUrl, requests) => {
      const send = (content: string) =>
        processChat(
          { model: "gemini-3.8-flash", messages: [{ role: "user", content }] },
          {
            userId: "health-user",
            injectedApiKey: "fixture-only-token",
            injectedBaseUrl: baseUrl,
            allowLocalHttpForTests: true,
          }
        );

      const supplied = await send(
        "Review this project's health and risks. The API integration milestone is blocked waiting on vendor sandbox access (target Dec 12). QA sign-off is planned for Dec 18. We have not confirmed whether QA depends on the API milestone."
      );
      assert.match(supplied.content, /Here is the review based on the update you shared/);
      assert.match(supplied.content, /Please confirm the dependency date/);
      const suppliedJson = supplied.content.match(/```sara-ui:composite\n([\s\S]*?)\n```/)?.[1];
      assert.ok(suppliedJson, "health review should include a composite block");
      const suppliedParsed = CompositePresentationPayloadSchema.parse(JSON.parse(suppliedJson));
      const suppliedHealth = suppliedParsed.blocks.find((block) => block.kind === "project_health");
      assert.ok(suppliedHealth && suppliedHealth.kind === "project_health");
      assert.equal(suppliedHealth.overallSignal, "blocked");
      assert.match(suppliedHealth.blockers[0]?.basis ?? "", /update says integration is blocked/);
      assert.match(suppliedHealth.potentialRisks[0]?.basis ?? "", /dependency date was supplied/);
      assert.doesNotMatch(supplied.content, /on track/i);

      const noDetails = await send(
        "Please review my project health and identify any milestone risks."
      );
      const noDetailsJson = noDetails.content.match(/```sara-ui:composite\n([\s\S]*?)\n```/)?.[1];
      assert.ok(
        noDetailsJson,
        "an explicit request without project details can use an insufficient-information block"
      );
      const noDetailsParsed = CompositePresentationPayloadSchema.parse(JSON.parse(noDetailsJson));
      const insufficient = noDetailsParsed.blocks.find((block) => block.kind === "project_health");
      assert.ok(insufficient && insufficient.kind === "project_health");
      assert.equal(insufficient.overallSignal, "insufficient_information");
      assert.ok(insufficient.unknowns.length > 0);
      assert.doesNotMatch(noDetails.content, /on track/i);

      const genericPlan = await send("Make me a 2-week plan to prepare for my project launch.");
      assert.match(genericPlan.content, /"kind"\s*:\s*"plan"/);
      assert.doesNotMatch(genericPlan.content, /project_health/);
      const estimate = await send(
        "Estimate a project timeline from 40 person-days of work at 10 person-days per week."
      );
      assert.doesNotMatch(estimate.content, /project_health/);
      assert.match(
        JSON.stringify(requests[3]?.body.systemInstruction),
        /only for explicit review requests with supplied facts/
      );
      assert.match(JSON.stringify(requests[0]?.body.systemInstruction), /explicitly asks/);
      assert.match(
        JSON.stringify(requests[0]?.body.systemInstruction),
        /Ground statuses and risk basis; invent no details or calculate lateness/
      );
      assert.equal(requests.length, 4);
    }
  );
});

test("cross-stage routing supports multi-turn comparison follow-ups and topic exits", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  process.env.INTELLIGENT_UI_V1 = "true";
  process.env.INTELLIGENT_UI_V1_USER_IDS = "decision-user";
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";

  const priorTable = `\`\`\`sara-ui:table\n${JSON.stringify(comparisonPayload)}\n\`\`\``;
  const updatedPayload = { ...comparisonPayload, title: "Updated Comparison" };

  await withGoogleServer(
    [
      { text: `\`\`\`sara-ui:table\n${JSON.stringify(updatedPayload)}\n\`\`\`` },
      { text: "Option A is cheaper because its listed price is $20." },
    ],
    async (baseUrl, requests) => {
      const followUpRes = await processChat(
        {
          model: "gemini-3.8-flash",
          messages: [
            { role: "user", content: "Compare Alpha and Beta for price." },
            { role: "assistant", content: priorTable },
            { role: "user", content: "Weight price higher and include Gamma." },
          ],
        },
        {
          userId: "decision-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );
      assert.match(followUpRes.content, /```sara-ui:table/);
      assert.match(followUpRes.content, /Updated Comparison/);
      assert.match(
        JSON.stringify(requests[0]?.body.systemInstruction),
        /<adaptive_intelligent_ui>/
      );

      const exitRes = await processChat(
        {
          model: "gemini-3.8-flash",
          messages: [
            { role: "user", content: "Compare Alpha and Beta for price." },
            { role: "assistant", content: priorTable },
            { role: "user", content: "Explain why Alpha is cheaper." },
          ],
        },
        {
          userId: "decision-user",
          injectedApiKey: "fixture-only-token",
          injectedBaseUrl: baseUrl,
          allowLocalHttpForTests: true,
        }
      );
      assert.doesNotMatch(exitRes.content, /```sara-ui:table/);
      assert.doesNotMatch(
        JSON.stringify(requests[1]?.body.systemInstruction),
        /Return valid JSON only/
      );
      assert.equal(requests.length, 2);
    }
  );
});

test("cross-stage format selection covers charts, diagrams, calculators, and ordinary prose near-misses", async (t) => {
  const saved = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const key of environmentKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  process.env.INTELLIGENT_UI_V1 = "true";
  process.env.INTELLIGENT_UI_V1_USER_IDS = "decision-user";
  process.env.INTELLIGENT_UI_V1_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_V1_MODELS = "google:gemini-3.8-flash";

  process.env.INTELLIGENT_UI_ADAPTIVE = "true";
  process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS = "decision-user";
  process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS = "google";
  process.env.INTELLIGENT_UI_ADAPTIVE_MODELS = "google:gemini-3.8-flash";

  const chartReply = `\`\`\`sara-ui:chart\n${JSON.stringify({
    type: "chart",
    chartType: "bar",
    title: "Weekly study hours",
    xAxisLabels: ["Mon", "Tue", "Wed"],
    series: [{ label: "Hours", values: [2, 3.5, 4] }],
  })}\n\`\`\``;

  const diagramReply = `\`\`\`sara-ui:composite\n${JSON.stringify({
    type: "composite",
    title: "HTTP Request Flow",
    blocks: [
      {
        kind: "diagram",
        title: "Browser to Database",
        nodes: [
          { id: "browser", title: "Browser" },
          { id: "api", title: "API Server" },
          { id: "db", title: "Database" },
        ],
        edges: [
          { from: "browser", to: "api" },
          { from: "api", to: "db" },
        ],
      },
    ],
  })}\n\`\`\``;

  const calculatorReply = `\`\`\`ripple\n${JSON.stringify({
    version: "1.0",
    state: { principal: 1000, rate: 5 },
    ui: {
      type: "SaraCalculator",
      props: {
        title: "Simple Interest",
        summary: "Estimate annual interest locally.",
        resultLabel: "Annual interest",
        expression: "state.principal * state.rate / 100",
        inputs: [
          { id: "principal", label: "Principal", min: 0, max: 100000, step: 100 },
          { id: "rate", label: "Rate (%)", min: 0, max: 50, step: 0.5 },
        ],
      },
    },
  })}\n\`\`\``;

  await withGoogleServer(
    [
      { text: chartReply },
      {
        text: "I cannot chart your study hours without numbers—share your daily hours and I can plot them.",
      },
      { text: diagramReply },
      {
        text: "An HTTP request is a message sent by a client to a server asking for a resource or action.",
      },
      { text: calculatorReply },
      {
        text: "Simple interest is calculated as Principal multiplied by Rate and Time: I = P * r * t.",
      },
      { text: "Hi! How can I help with your studies today?" },
    ],
    async (baseUrl, requests) => {
      const send = (content: string) =>
        processChat(
          { model: "gemini-3.8-flash", messages: [{ role: "user", content }] },
          {
            userId: "decision-user",
            injectedApiKey: "fixture-only-token",
            injectedBaseUrl: baseUrl,
            allowLocalHttpForTests: true,
          }
        );

      // 1. Grounded chart -> valid sara-ui:chart
      const chartRes = await send("Chart my study hours: Mon 2, Tue 3.5, Wed 4.");
      assert.match(chartRes.content, /```sara-ui:chart/);

      // 2. Missing-data chart near-miss -> stays honest prose
      const missingDataChartRes = await send("Plot my study hours this month.");
      assert.doesNotMatch(missingDataChartRes.content, /```sara-ui:/);

      // 3. Diagram request -> valid composite diagram
      const diagramRes = await send("Diagram how an HTTP request flows from browser to database.");
      assert.match(diagramRes.content, /```sara-ui:composite/);
      assert.match(diagramRes.content, /"kind"\s*:\s*"diagram"/);

      // 4. Definition near-miss -> stays prose
      const defRes = await send("What is the definition of an HTTP request?");
      assert.doesNotMatch(defRes.content, /```sara-ui:/);

      // 5. Explicit calculator tool -> valid ripple surface
      const calcRes = await send("Give me an interactive simple interest calculator.");
      assert.match(calcRes.content, /```ripple/);

      // 6. Formula near-miss -> stays prose
      const formulaRes = await send("What is the formula for simple interest?");
      assert.doesNotMatch(formulaRes.content, /```(?:ripple|sara-ui:)/);

      // 7. Ordinary greeting -> stays prose
      const greetingRes = await send("Hi Sara");
      assert.doesNotMatch(greetingRes.content, /```(?:ripple|sara-ui:)/);

      assert.equal(requests.length, 7);
    }
  );
});
