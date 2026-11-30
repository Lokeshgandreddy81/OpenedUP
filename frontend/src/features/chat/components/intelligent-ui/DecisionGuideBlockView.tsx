import React from "react";
import type { PresentationDecisionGuideBlock } from "@charan-interiors/contracts";

interface DecisionGuideBlockViewProps {
  block: PresentationDecisionGuideBlock;
  onSelectSuggestion?: (prompt: string) => void;
}

export const DecisionGuideBlockView: React.FC<DecisionGuideBlockViewProps> = ({
  block,
  onSelectSuggestion,
}) => {
  const [stepIndex, setStepIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const isSummary = stepIndex >= block.questions.length;
  const question = block.questions[stepIndex];
  const selectedChoice = question
    ? question.choices.find((choice) => choice.id === answers[question.id])
    : undefined;

  const submitAnswers = () => {
    if (!onSelectSuggestion || Object.keys(answers).length !== block.questions.length) return;
    const transcript = block.questions
      .map((item) => {
        const choice = item.choices.find((candidate) => candidate.id === answers[item.id]);
        return choice ? `Q: ${item.question}\nA: ${choice.label}` : null;
      })
      .filter((entry): entry is string => entry !== null)
      .join("\n\n");
    if (transcript) onSelectSuggestion(`Decision guide answers:\n${transcript}`);
  };

  return (
    <section
      className="space-y-4 py-1"
      data-presentation-block="decision_guide"
      aria-label={block.title}
    >
      <header className="space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
          Decision guide
        </p>
        <h3 className="font-serif text-[20px] leading-tight tracking-[-0.02em] text-neutral-950">
          {block.title}
        </h3>
      </header>

      {!isSummary && question ? (
        <div className="space-y-3" aria-live="polite">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
              Question {stepIndex + 1} of {block.questions.length}
            </p>
            <h4 className="mt-1 text-[15px] font-semibold text-neutral-900">{question.question}</h4>
            {question.description && (
              <p className="mt-1 text-[13px] leading-5 text-neutral-600">{question.description}</p>
            )}
          </div>
          <div role="group" aria-label="Choose an answer" className="grid gap-2">
            {question.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                aria-pressed={answers[question.id] === choice.id}
                onClick={() =>
                  setAnswers((current) => ({ ...current, [question.id]: choice.id }))
                }
                className={`rounded-xl px-3 py-2.5 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 ${answers[question.id] === choice.id ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-800 hover:bg-neutral-200"}`}
              >
                {choice.label}
              </button>
            ))}
          </div>
          {selectedChoice && (
            <ul aria-label="How this choice affects options" className="space-y-2 border-l-2 border-neutral-300 pl-3">
              {selectedChoice.effects.map((effect) => {
                const option = block.options.find((candidate) => candidate.id === effect.optionId);
                if (!option) return null;
                return (
                  <li key={effect.optionId} className="text-[12.5px] leading-5 text-neutral-700">
                    <span className="font-medium text-neutral-900">{option.title}: </span>
                    <span>{effect.impact === "supports" ? "Supports — " : "Trade-off — "}{effect.text}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-3" aria-live="polite">
          <h4 className="text-[15px] font-semibold text-neutral-900">Trade-offs from your answers</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {block.options.map((option) => (
              <section key={option.id} className="space-y-2 border-t border-neutral-200 pt-2">
                <div>
                  <h5 className="font-serif text-[16px] text-neutral-950">{option.title}</h5>
                  <p className="mt-1 text-[12.5px] leading-5 text-neutral-600">{option.summary}</p>
                </div>
                <ul className="space-y-1.5">
                  {block.questions.flatMap((item) => {
                    const choice = item.choices.find((candidate) => candidate.id === answers[item.id]);
                    if (!choice) return [];
                    const effect = choice.effects.find((candidate) => candidate.optionId === option.id);
                    return effect
                      ? [
                          <li key={`${item.id}-${choice.id}-${option.id}`} className="text-[12px] leading-5 text-neutral-700">
                            <span className="font-medium">{item.question} — {choice.label}: </span>
                            <span>{effect.impact === "supports" ? "Supports — " : "Trade-off — "}{effect.text}</span>
                          </li>,
                        ]
                      : [];
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}

      <nav
        aria-label="Decision guide steps"
        className={`flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-3 ${isSummary ? "pr-12 sm:pr-0" : ""}`}
      >
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
          className="rounded-full bg-white px-3 py-2 text-[12px] font-medium text-neutral-700 disabled:cursor-not-allowed disabled:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
        >
          Back
        </button>
        {isSummary ? (
          <button
            type="button"
            disabled={!onSelectSuggestion}
            onClick={submitAnswers}
            className="rounded-full bg-neutral-900 px-3.5 py-2 text-[12px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2"
          >
            Continue with these answers
          </button>
        ) : (
          <button
            type="button"
            disabled={!selectedChoice}
            onClick={() => setStepIndex((current) => Math.min(block.questions.length, current + 1))}
            className="rounded-full bg-neutral-900 px-3.5 py-2 text-[12px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-2"
          >
            {stepIndex === block.questions.length - 1 ? "Review trade-offs" : "Next"}
          </button>
        )}
      </nav>
    </section>
  );
};
