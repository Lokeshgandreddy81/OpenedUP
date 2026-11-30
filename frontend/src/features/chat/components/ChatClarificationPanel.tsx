import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import type { ChatClarificationRequest } from "@charan-interiors/contracts";

interface ChatClarificationPanelProps {
  request: ChatClarificationRequest;
  onSubmit: (answers: string) => void;
  onDismiss: () => void;
}

type Answer = { optionId: string; label: string; custom?: string };

function isCustomOption(id: string, label: string) {
  return (
    /^(custom|other|own|freeform)$/i.test(id) || /something else|type your own|other/i.test(label)
  );
}

export function ChatClarificationPanel({
  request,
  onSubmit,
  onDismiss,
}: ChatClarificationPanelProps) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const question = request.questions[0];
  const answer = question ? answers[question.id] : undefined;
  const selectedOption = useMemo(
    () => question?.options.find((option) => option.id === answer?.optionId),
    [question, answer]
  );
  const isCustom = Boolean(
    answer?.optionId === "custom" ||
      (selectedOption && isCustomOption(selectedOption.id, selectedOption.label))
  );
  const canContinue = Boolean(answer && (!isCustom || answer.custom?.trim()));

  useEffect(() => {
    setAnswers({});
  }, [request]);

  if (!question) return null;

  const chooseOption = (optionId: string) => {
    const option = question.options.find((item) => item.id === optionId);
    if (!option) return;
    setAnswers((current) => ({
      ...current,
      [question.id]: { optionId: option.id, label: option.label },
    }));
  };

  const chooseCustom = () => {
    setAnswers((current) => ({
      ...current,
      [question.id]: { optionId: "custom", label: "Type your own answer" },
    }));
  };

  const continueFlow = () => {
    if (!canContinue || !answer) return;
    const formattedAnswers = `- ${question.prompt}: ${
      isCustom ? answer.custom?.trim() || "Type your own answer" : answer.label
    }`;
    onSubmit(`Here are my answers to your clarifying questions:\n${formattedAnswers}`);
  };

  const normalOptions = question.options.filter(
    (option) => !isCustomOption(option.id, option.label)
  );

  return (
    <section
      aria-label="Clarify your request"
      className="pointer-events-auto mx-auto flex w-full max-w-[44rem] flex-col overflow-hidden rounded-2xl border border-[#dadada] bg-white shadow-[0_12px_40px_rgba(15,23,42,0.10)]"
    >
      <div className="px-3 pt-2 pb-2">
        <div className="text-sm font-medium text-[#b2b2b2]">Question</div>
        <h2 className="mt-1 text-[17px] font-medium leading-6 tracking-tight text-neutral-950">
          {question.prompt}
        </h2>
        <div className="mt-1 text-xs text-[#808080]">Select one answer</div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="space-y-6">
          {normalOptions.map((option, index) => {
            const selected = answer?.optionId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => chooseOption(option.id)}
                aria-pressed={selected}
                className={`flex min-h-11 w-full items-start gap-3 rounded-xl px-3.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                  selected ? "bg-neutral-100 text-[#161616]" : "text-[#161616] hover:bg-neutral-50"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold leading-5">
                    {option.label}
                  </span>
                  {option.description && (
                    <span className="mt-0.5 block text-xs leading-5 text-[#5c5c5c]">
                      {option.description}
                    </span>
                  )}
                </span>
                <span
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums ${
                    selected
                      ? "border-[#d4d4d4] bg-neutral-100 text-[#404040]"
                      : "border-[#d4d4d4] bg-[#eeeeee] text-[#5c5c5c]"
                  }`}
                >
                  {selected ? <Check size={13} strokeWidth={2.5} /> : index + 1}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={chooseCustom}
            aria-pressed={isCustom}
            className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
              isCustom ? "bg-neutral-100 text-[#161616]" : "text-[#808080] hover:bg-neutral-50"
            }`}
          >
            <span className="text-base leading-none">•</span>
            <span className="text-[13px] font-medium">Type your own answer…</span>
          </button>

          {isCustom && (
            <textarea
              autoFocus
              value={answer?.custom ?? ""}
              onChange={(event) =>
                setAnswers((current) => ({
                  ...current,
                  [question.id]: {
                    optionId: "custom",
                    label: "Type your own answer",
                    custom: event.target.value,
                  },
                }))
              }
              rows={2}
              placeholder="Type your answer…"
              className="mt-2 w-full resize-y rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 py-2.5 text-sm leading-5 text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200"
            />
          )}
        </div>
      </div>

      <footer className="flex shrink-0 items-center justify-between border-t border-neutral-100 px-3 py-3">
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full px-3 py-1.5 text-sm font-medium text-[#5c5c5c] transition hover:bg-neutral-100 hover:text-[#161616] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          Dismiss
        </button>
        <button
          type="button"
          onClick={continueFlow}
          disabled={!canContinue}
          className="rounded-full px-3 py-1.5 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          Submit
        </button>
      </footer>
    </section>
  );
}