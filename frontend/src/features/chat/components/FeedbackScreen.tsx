import React from "react";
import { ArrowLeft, MessageSquareQuote } from "lucide-react";

interface FeedbackScreenProps {
  onBack: () => void;
}

export const FeedbackScreen: React.FC<FeedbackScreenProps> = ({ onBack }) => {
  return (
    <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-white text-neutral-900">
      <header className="flex h-14 shrink-0 items-center border-b border-neutral-100 px-5 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-[12px] font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 cursor-pointer"
        >
          <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
          Back to chat
        </button>
      </header>

      <section className="mx-auto w-full max-w-[920px] px-5 pb-12 pt-9 sm:px-8 sm:pt-12">
        <div className="mb-7 border-b border-neutral-100 pb-6">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-400">
            <MessageSquareQuote size={14} strokeWidth={1.8} aria-hidden="true" />
            Feedback
          </div>
          <h1 className="font-serif text-[30px] font-normal leading-tight tracking-[-0.025em] text-neutral-950 sm:text-[34px]">
            Feedback
          </h1>
          <p className="mt-2 text-[13px] leading-6 text-neutral-500">
            Share your thoughts, report issues, or suggest improvements.
          </p>
        </div>

        {/* Clean, neat empty canvas container ready for future content */}
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-neutral-200/70 bg-neutral-50/40 px-6 py-12 text-center">
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
            <MessageSquareQuote size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h2 className="text-[15px] font-semibold text-neutral-900">Feedback</h2>
          <p className="mt-1.5 max-w-sm text-[12.5px] leading-5 text-neutral-500">
            This space is ready for feedback.
          </p>
        </div>
      </section>
    </main>
  );
};

export default FeedbackScreen;
