import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import type { ChatMessage } from "./components/chatTypes";
import { ChatMessages } from "./components/ChatMessages";
import "../../index.css";

const diagram = [
  "```mermaid",
  "sequenceDiagram",
  "    participant A as Workflow",
  "    participant B as Service",
  ...Array.from({ length: 16 }, (_, index) => `    A->>B: Stage ${index + 1}`),
  "```",
].join("\n");

const contentBeforeDiagram = [
  "This local preview simulates a streamed answer with a diagram that is still rendering.",
  "The diagram is queued above a visible landmark and more response text.",
  "*Rendering diagram...*",
  "## Reader landmark after diagram",
  "Keep this heading at the same position while the diagram above expands into its rendered form.",
  ...Array.from(
    { length: 18 },
    (_, index) =>
      `### Later section ${index + 1}\nThis paragraph keeps the response long enough to test manual reading and follow-latest behavior. It should remain readable while new visual content settles above it.`
  ),
].join("\n\n");

const previewContent = [
  "This local preview simulates a streamed answer with a diagram that is still rendering.",
  "The diagram placeholder is followed by a visible landmark and more response text.",
  diagram,
  "## Reader landmark after diagram",
  "Keep this heading at the same position while the diagram above expands into its rendered form.",
  ...Array.from(
    { length: 18 },
    (_, index) =>
      `### Later section ${index + 1}\nThis paragraph keeps the response long enough to test manual reading and follow-latest behavior. It should remain readable while new visual content settles above it.`
  ),
].join("\n\n");

function createMessages(isStreaming: boolean): ChatMessage[] {
  return [
    {
      id: "preview-user",
      role: "user",
      content: "Show me a staged workflow and explain each step.",
    },
    {
      id: "preview-assistant",
      role: "assistant",
      content: isStreaming ? contentBeforeDiagram : previewContent,
      isStreaming,
    },
  ];
}

const ChatScrollPreview: React.FC = () => {
  const [isStreaming, setIsStreaming] = useState(true);
  const [messages, setMessages] = useState(() => createMessages(true));

  const reset = () => {
    setIsStreaming(true);
    setMessages(createMessages(true));
  };

  const complete = () => {
    setIsStreaming(false);
    setMessages(createMessages(false));
  };

  const scrollToLandmark = () => {
    const scrollContainer = document.querySelector<HTMLElement>('[aria-label="Chat messages"]');
    if (!scrollContainer) return;
    const landmark = [
      ...scrollContainer.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6"),
    ].find((heading) => heading.textContent?.includes("Reader landmark after diagram"));
    if (!landmark) return;
    const targetTop =
      landmark.getBoundingClientRect().top -
      scrollContainer.getBoundingClientRect().top +
      scrollContainer.scrollTop -
      20;
    scrollContainer.scrollTop = targetTop;
    scrollContainer.dispatchEvent(new Event("scroll", { bubbles: true }));
  };

  return (
    <main className="flex h-dvh flex-col gap-3 bg-neutral-50 p-3 sm:p-4">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2">
        <div>
          <h1 className="font-serif text-base font-normal text-neutral-900">
            Chat scroll stability preview
          </h1>
          <p className="text-xs text-neutral-500">
            Diagram state: {isStreaming ? "rendering" : "complete"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={scrollToLandmark}
            className="rounded-full bg-neutral-100 px-3 py-1.5 text-xs text-neutral-800 hover:bg-neutral-200"
          >
            Scroll to landmark
          </button>
          <button
            type="button"
            onClick={complete}
            disabled={!isStreaming}
            className="rounded-full bg-neutral-900 px-3 py-1.5 text-xs text-white disabled:opacity-50"
          >
            Complete response
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-700"
          >
            Reset
          </button>
        </div>
      </header>
      <section className="relative flex min-h-0 flex-1 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <ChatMessages
          messages={messages}
          isThinking={false}
          isResponding={isStreaming}
          thinkingElapsedSeconds={1}
        />
      </section>
    </main>
  );
};

const root = createRoot(document.getElementById("root")!);
root.render(<ChatScrollPreview />);

if (import.meta.hot) {
  import.meta.hot.dispose(() => root.unmount());
}
