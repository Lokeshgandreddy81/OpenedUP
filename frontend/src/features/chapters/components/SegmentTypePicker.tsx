import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { SegmentCorrectionMetadata } from "@charan-interiors/contracts";
import { SEGMENT_TYPE_LABELS, SEGMENT_TYPES } from "./segmentTypes";

interface SegmentTypePickerProps {
  id: string;
  value: SegmentCorrectionMetadata["segment_type"];
  disabled?: boolean;
  onChange: (value: SegmentCorrectionMetadata["segment_type"]) => void;
}

export function SegmentTypePicker({
  id,
  value,
  disabled = false,
  onChange,
}: SegmentTypePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(SEGMENT_TYPES.indexOf(value));
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const currentIndex = Math.max(0, SEGMENT_TYPES.indexOf(value));

  useEffect(() => {
    if (isOpen) optionRefs.current[activeIndex]?.focus();
  }, [activeIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !pickerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [id, isOpen]);

  const openAt = (index: number) => {
    setActiveIndex((index + SEGMENT_TYPES.length) % SEGMENT_TYPES.length);
    setIsOpen(true);
  };

  const choose = (type: SegmentCorrectionMetadata["segment_type"]) => {
    onChange(type);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const moveActive = (direction: -1 | 1) => {
    const nextIndex = (activeIndex + direction + SEGMENT_TYPES.length) % SEGMENT_TYPES.length;
    setActiveIndex(nextIndex);
    optionRefs.current[nextIndex]?.focus();
  };

  return (
    <div ref={pickerRef} className="relative" data-segment-picker={id}>
      <span id={`${id}-label`} className="mb-1 block px-1 text-[11px] font-medium text-neutral-500">
        Type
      </span>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-listbox`}
        onClick={() => {
          if (isOpen) setIsOpen(false);
          else openAt(currentIndex);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            openAt(currentIndex + 1);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            openAt(currentIndex - 1);
          } else if (event.key === "Escape" && isOpen) {
            event.preventDefault();
            event.stopPropagation();
            setIsOpen(false);
          }
        }}
        className="flex h-9 w-full items-center justify-between rounded-md bg-neutral-100 px-2.5 text-left text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span id={`${id}-value`}>{SEGMENT_TYPE_LABELS[value]}</span>
        <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="absolute left-0 right-0 top-full z-30 mt-0.5 max-h-[min(13rem,calc(100dvh-1rem))] overflow-y-auto rounded-lg border border-neutral-200 bg-white p-1 shadow-xl shadow-black/10"
        >
          {SEGMENT_TYPES.map((type, index) => (
            <button
              key={type}
              ref={(node) => {
                optionRefs.current[index] = node;
              }}
              type="button"
              role="option"
              aria-selected={value === type}
              tabIndex={-1}
              onClick={() => choose(type)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  moveActive(1);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  moveActive(-1);
                } else if (event.key === "Home") {
                  event.preventDefault();
                  setActiveIndex(0);
                  optionRefs.current[0]?.focus();
                } else if (event.key === "End") {
                  event.preventDefault();
                  const lastIndex = SEGMENT_TYPES.length - 1;
                  setActiveIndex(lastIndex);
                  optionRefs.current[lastIndex]?.focus();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  setIsOpen(false);
                  triggerRef.current?.focus();
                } else if (event.key === "Tab") {
                  setIsOpen(false);
                }
              }}
              className={`flex h-8 !min-h-8 w-full items-center justify-between rounded-md px-2.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-800 ${
                value === type
                  ? "bg-neutral-100 font-medium text-neutral-950"
                  : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
              }`}
            >
              {SEGMENT_TYPE_LABELS[type]}
              {value === type && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
