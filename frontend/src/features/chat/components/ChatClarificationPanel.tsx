import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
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
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const question = request.questions[questionIndex];
  const answer = question ? answers[question.id] : undefined;
  const selectedOption = useMemo(
    () => question?.options.find((option) => option.id === answer?.optionId),
    [question, answer]
  );
  const isCustom = Boolean(
    selectedOption && isCustomOption(selectedOption.id, selectedOption.label)
  );
  const canContinue = Boolean(answer && (!isCustom || answer.custom?.trim()));

  useEffect(() => {
    setQuestionIndex(0);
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

  const continueFlow = () => {
    if (!canContinue) return;
    if (questionIndex < request.questions.length - 1) {
      setQuestionIndex((index) => index + 1);
      return;
    }
    const formattedAnswers = request.questions
      .map((item) => {
        const currentAnswer = answers[item.id];
        return currentAnswer
          ? `- ${item.prompt}: ${currentAnswer.custom?.trim() || currentAnswer.label}`
          : null;
      })
      .filter(Boolean)
      .join("\n");
    onSubmit(`Here are my answers to your clarifying questions:\n${formattedAnswers}`);
  };

  return (
    <section
      aria-label="Clarify your request"
      className="pointer-events-auto mx-auto flex max-h-[min(56dvh,34rem)] w-full max-w-[44rem] flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.10)]"
    >
      <header className="flex shrink-0 items-center gap-3 px-5 pt-4">
        <div className="min-w-0 flex-1 text-sm font-medium text-neutral-600">
          {request.title || "A few details will help"}
          <span className="ml-2 text-xs tabular-nums text-neutral-400">
            {questionIndex + 1} of {request.questions.length}
          </span>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {request.questions.map((item, index) => (
            <span
              key={item.id}
              className={`h-[3px] w-5 rounded-full ${index <= questionIndex ? "bg-neutral-400" : "bg-neutral-200"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss clarifying questions"
          className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          <X size={16} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-3">
        <h2 className="font-serif text-[17px] sm:text-[18px] font-normal tracking-tight text-neutral-950 leading-6">
          {question.prompt}
        </h2>
        <div className="mt-3 space-y-1">
          {question.options.map((option, index) => {
            const selected = answer?.optionId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => chooseOption(option.id)}
                aria-pressed={selected}
                className={`flex min-h-11 w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${selected ? "bg-neutral-100 text-neutral-950 font-medium" : "text-neutral-800 hover:bg-neutral-50"}`}
              >
                <span
                  className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums ${selected ? "border-neutral-300 bg-neutral-100 text-neutral-700" : "border-neutral-200 bg-neutral-50 text-neutral-500"}`}
                >
                  {selected ? <Check size={13} strokeWidth={2.5} /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold leading-5 sm:text-sm">
                    {option.label}
                  </span>
                  {option.description && (
                    <span className="mt-0.5 block text-xs leading-5 text-neutral-500">
                      {option.description}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {isCustom && (
          <textarea
            autoFocus
            value={answer?.custom ?? ""}
            onChange={(event) =>
              setAnswers((current) => ({
                ...current,
                [question.id]: {
                  optionId: selectedOption?.id ?? "custom",
                  label: answer?.label ?? selectedOption?.label ?? "Other",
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

      <footer className="flex shrink-0 items-center justify-between border-t border-neutral-100 px-5 py-3">
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full px-3 py-1.5 text-sm font-medium text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          Dismiss
        </button>
        <div className="flex items-center gap-2">
          {questionIndex > 0 && (
            <button
              type="button"
              onClick={() => setQuestionIndex((index) => Math.max(0, index - 1))}
              className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              <ChevronLeft size={15} /> Back
            </button>
          )}
          <button
            type="button"
            onClick={continueFlow}
            disabled={!canContinue}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-neutral-100 px-4 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 shadow-2xs"
          >
            {questionIndex === request.questions.length - 1 ? "Submit" : "Next"}
            {questionIndex < request.questions.length - 1 && <ChevronRight size={15} />}
          </button>
        </div>
      </footer>
    </section>
  );
}
