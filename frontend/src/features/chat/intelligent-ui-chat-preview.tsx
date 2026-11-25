import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import type { ComparisonTablePayload } from "@charan-interiors/contracts";
import { ChatMessages } from "./components/ChatMessages.js";
import type { ChatMessage } from "./components/chatTypes.js";
import "../../index.css";

const payload: ComparisonTablePayload = {
  type: "comparison_table",
  title: "Course choice",
  columns: [{ key: "price", header: "Price" }],
  rows: [
    { criterion: "Alpha", price: 20 },
    { criterion: "Beta", price: 30 },
  ],
  criteria: [{ id: "price", name: "Price", weight: 5, direction: "lower" }],
  cells: [
    { optionId: "Alpha", criterionId: "price", value: 20, score: 8 },
    { optionId: "Beta", criterionId: "price", value: 30, score: 5 },
  ],
  evidence: [],
};

const validContent = `A useful comparison follows.\n\n\`\`\`sara-ui:table\n${JSON.stringify(payload)}\n\`\`\`\n\nCheck the figures before deciding.`;
const invalidContent =
  'The answer text remains visible.\n\n```sara-ui:table\n{"type":"comparison_table","rows":[]}\n```\n\nThis conclusion needs more data.';
const compositeContent = `Intro text stays with Sara's visual answer.

\`\`\`sara-ui:composite
${JSON.stringify({
  type: "composite",
  title: "How an async request completes",
  subtitle: "A short, readable walkthrough",
  blocks: [
    { kind: "text", title: "The idea", body: "Waiting does not block the JavaScript thread." },
    { kind: "callout", tone: "insight", body: "The event loop resumes work when its result is ready." },
    {
      kind: "steps",
      title: "The sequence",
      steps: [
        { title: "Start", body: "Send the request." },
        { title: "Wait", body: "Keep handling other work." },
        { title: "Resume", body: "Handle the result." },
      ],
    },
  ],
})}
\`\`\`

Closing text remains visible.`;
const planContent = `Let's make this manageable.

\`\`\`sara-ui:composite
${JSON.stringify({
  type: "composite",
  title: "Prepare the launch",
  blocks: [{
    kind: "plan",
    title: "Launch checklist",
    steps: [
      { title: "Define the goal", body: "Write down the outcome and who it serves." },
      { title: "Review the work", body: "Check the result against the goal." },
    ],
  }],
})}
\`\`\``;

function createMessage(caseName: string): ChatMessage {
  const content =
    window.localStorage.getItem("intelligent_ui_full_trace_content") ??
    (caseName === "near-miss"
      ? "Explain whether to use TCP or UDP historically."
      : caseName === "invalid"
        ? invalidContent
        : caseName === "composite"
          ? compositeContent
          : caseName === "plan"
            ? planContent
              : validContent);
  return {
    id: "assistant-preview",
    role: "assistant",
    content,
    timestamp: new Date(0).toISOString(),
    retryPayload: {
      prompt: "Compare options",
      model: "gpt-6-luna",
      effort: "Medium",
      attachments: [],
    },
  };
}

const caseName = new URLSearchParams(window.location.search).get("case") ?? "workspace";
const root = createRoot(document.getElementById("root")!);

function Preview() {
  const [message, setMessage] = useState(createMessage(caseName));
  const [isThinking, setIsThinking] = useState(false);
  return (
    <main className="mx-auto flex h-screen w-full max-w-4xl flex-col px-4 py-6">
      <ChatMessages
        messages={[message]}
        isThinking={isThinking}
        isResponding={false}
        thinkingElapsedSeconds={0}
        onRetryMessage={async (_messageId, retryPayload) => {
          setIsThinking(true);
          try {
            const response = await fetch("/api/chat/stream", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(retryPayload),
            });
            const result = (await response.json()) as { content: string };
            setMessage((current) => ({ ...current, content: result.content }));
          } finally {
            setIsThinking(false);
          }
        }}
      />
    </main>
  );
}

root.render(<Preview />);
