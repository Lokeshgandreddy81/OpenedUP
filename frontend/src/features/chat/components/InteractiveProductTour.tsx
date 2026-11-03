import React, { useState, useEffect, useCallback, useRef } from "react";
import { Sparkles, ArrowRight, ArrowLeft, X, Check } from "lucide-react";

export interface TourStep {
  targetSelector: string;
  title: string;
  description: string;
  position?: "top" | "bottom" | "left" | "right";
}

const TOUR_STEPS: TourStep[] = [
  {
    targetSelector: '[data-tour="composer"]',
    title: "Intelligent Composer",
    description:
      "Type any instruction, drop PDFs/spreadsheets, or click '+' to attach files and multi-format context.",
    position: "bottom",
  },
  {
    targetSelector: '[data-tour="model-selector"]',
    title: "Frontier Models & Effort",
    description:
      "Seamlessly select models (Nemotron, Claude, GPT) and dial in reasoning effort for deep analysis.",
    position: "top",
  },
  {
    targetSelector: '[data-tour="starter-prompts"]',
    title: "Curated Jumpstarts",
    description:
      "One-click prompts to explain concepts, draft documents, or run complex domain breakdowns.",
    position: "bottom",
  },
  {
    targetSelector: '[data-tour="sidebar-nav"]',
    title: "Unified Workspace Hub",
    description:
      "Switch effortlessly between Projects, live Artifacts, Chapter study books, and Scheduled background jobs.",
    position: "right",
  },
];

export interface InteractiveProductTourProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InteractiveProductTour: React.FC<InteractiveProductTourProps> = ({
  isOpen,
  onClose,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = TOUR_STEPS[currentStepIndex];

  const updateTargetPosition = useCallback(() => {
    if (!step) return;
    const targetEl = document.querySelector(step.targetSelector);
    if (targetEl) {
      setTargetRect(targetEl.getBoundingClientRect());
    } else {
      setTargetRect(null);
    }
  }, [step]);

  useEffect(() => {
    if (!isOpen) {
      setCurrentStepIndex(0);
      setTargetRect(null);
      return;
    }

    updateTargetPosition();

    const handleResize = () => updateTargetPosition();
    const handleScroll = () => updateTargetPosition();
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [isOpen, updateTargetPosition]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        if (currentStepIndex < TOUR_STEPS.length - 1) {
          setCurrentStepIndex((prev) => prev + 1);
        }
      } else if (e.key === "ArrowLeft") {
        if (currentStepIndex > 0) {
          setCurrentStepIndex((prev) => prev - 1);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentStepIndex, onClose]);

  if (!isOpen || !step) return null;

  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === TOUR_STEPS.length - 1;

  // Calculate tooltip placement
  const calculateCardStyle = () => {
    if (!targetRect) {
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      };
    }

    const margin = 12;
    const cardWidth = 320;
    const cardHeight = 170;
    const pos = step.position || "bottom";

    let top = 0;
    let left = 0;

    if (pos === "bottom") {
      top = targetRect.bottom + margin;
      left = Math.max(16, Math.min(window.innerWidth - cardWidth - 16, targetRect.left + (targetRect.width - cardWidth) / 2));
      if (top + cardHeight > window.innerHeight - 16) {
        top = Math.max(16, targetRect.top - cardHeight - margin);
      }
    } else if (pos === "top") {
      top = targetRect.top - cardHeight - margin;
      left = Math.max(16, Math.min(window.innerWidth - cardWidth - 16, targetRect.left + (targetRect.width - cardWidth) / 2));
      if (top < 16) {
        top = targetRect.bottom + margin;
      }
    } else if (pos === "right") {
      top = Math.max(16, Math.min(window.innerHeight - cardHeight - 16, targetRect.top));
      left = targetRect.right + margin;
      if (left + cardWidth > window.innerWidth - 16) {
        left = Math.max(16, targetRect.left - cardWidth - margin);
      }
    } else {
      top = targetRect.bottom + margin;
      left = targetRect.left;
    }

    return {
      top: `${top}px`,
      left: `${left}px`,
    };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive product tour"
      className="fixed inset-0 z-50 overflow-hidden select-none animate-in fade-in duration-200"
    >
      {/* Dimmed backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-neutral-950/40 backdrop-blur-[2px] transition-opacity"
      />

      {/* Target Element Spotlight Ring */}
      {targetRect && (
        <div
          style={{
            top: `${targetRect.top - 4}px`,
            left: `${targetRect.left - 4}px`,
            width: `${targetRect.width + 8}px`,
            height: `${targetRect.height + 8}px`,
          }}
          className="pointer-events-none fixed z-50 rounded-2xl ring-2 ring-blue-500/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.36),0_0_30px_rgba(59,130,246,0.30)] transition-all duration-300 ease-out"
        />
      )}

      {/* Interactive Tooltip Card */}
      <div
        ref={cardRef}
        style={calculateCardStyle()}
        className="fixed z-50 w-[min(calc(100vw-2rem),330px)] rounded-2xl bg-white p-4 text-neutral-900 border border-black/[0.08] shadow-[0_16px_40px_rgba(0,0,0,0.16),0_2px_8px_rgba(0,0,0,0.04)] animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
          <div className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-900 text-white shrink-0 shadow-2xs">
              <Sparkles size={11} />
            </span>
            <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-500">
              Feature Tour · Step {currentStepIndex + 1} of {TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Skip tour"
            aria-label="Skip tour"
            className="h-6 w-6 rounded-md flex items-center justify-center text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition cursor-pointer border-0"
          >
            <X size={14} />
          </button>
        </div>

        {/* Content */}
        <div className="pt-3">
          <h3 className="text-[14px] font-semibold text-neutral-950 tracking-tight">
            {step.title}
          </h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-600">
            {step.description}
          </p>
        </div>

        {/* Footer controls */}
        <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between">
          {/* Step dots */}
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === currentStepIndex
                    ? "w-4 bg-neutral-900"
                    : "w-1.5 bg-neutral-200"
                }`}
              />
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            {!isFirstStep && (
              <button
                type="button"
                onClick={() => setCurrentStepIndex((prev) => prev - 1)}
                className="h-7 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11.5px] font-medium text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 transition cursor-pointer border-0"
              >
                <ArrowLeft size={12} />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLastStep) {
                  onClose();
                } else {
                  setCurrentStepIndex((prev) => prev + 1);
                }
              }}
              className="h-7 px-3 rounded-lg inline-flex items-center gap-1.5 text-[11.5px] font-semibold bg-neutral-900 text-white hover:bg-black transition shadow-xs cursor-pointer border-0"
            >
              <span>{isLastStep ? "Finish" : "Next"}</span>
              {isLastStep ? <Check size={12} /> : <ArrowRight size={12} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
