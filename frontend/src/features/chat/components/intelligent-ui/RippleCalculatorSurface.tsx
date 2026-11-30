import React from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import type { RippleCalculatorPayload } from "@charan-interiors/contracts";
import { evaluateRippleCalculatorExpression } from "@charan-interiors/contracts";
import { readInteractiveUiState, writeInteractiveUiState } from "./interactiveUiState";

export const RippleCalculatorSurface: React.FC<{
  data: RippleCalculatorPayload;
  stateKey?: string;
}> = ({ data, stateKey }) => {
  const [values, setValues] = React.useState<Record<string, string>>(() =>
    readCalculatorValues(data, stateKey)
  );
  const [statusMessage, setStatusMessage] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const inputIdPrefix = React.useId();
  const defaults = React.useMemo(() => initialCalculatorDefaults(data), [data]);
  const isAtDefaults = data.inputs.every((input) => values[input.id] === defaults[input.id]);
  React.useEffect(() => {
    writeInteractiveUiState(stateKey, { values });
  }, [stateKey, values]);
  const numericValues = Object.fromEntries(
    Object.entries(values).map(([id, value]) => [id, Number(value)])
  );
  const inputsValid = data.inputs.every((input) => {
    const value = numericValues[input.id];
    return Number.isFinite(value) && value >= input.min && value <= input.max;
  });
  let result: number | null = null;
  if (inputsValid) {
    try {
      result = evaluateRippleCalculatorExpression(data.expression, numericValues);
    } catch {
      result = null;
    }
  }

  return (
    <section
      className="my-5 space-y-4 bg-neutral-50/70 px-5 py-5 sm:px-6"
      aria-label={data.title}
      data-ripple-calculator
    >
      <header className="space-y-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-700">
          Interactive tool
        </p>
        <h2 className="font-serif text-[22px] leading-tight tracking-[-0.02em] text-neutral-950 sm:text-[26px]">
          {data.title}
        </h2>
        {data.summary && (
          <p className="max-w-2xl text-[13px] leading-5 text-neutral-600">{data.summary}</p>
        )}
      </header>
      {data.assumptions && data.assumptions.length > 0 && (
        <section aria-label="Planning assumptions" className="space-y-1 border-l-2 border-neutral-300 pl-3">
          <h3 className="text-[12px] font-medium text-neutral-800">Assumptions</h3>
          <ul className="list-disc space-y-1 pl-4 text-[12px] leading-5 text-neutral-600">
            {data.assumptions.map((assumption, index) => (
              <li key={`${index}-${assumption}`}>{assumption}</li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {data.inputs.map((input) => {
          const value = values[input.id] ?? "";
          const inputId = `${inputIdPrefix}-${input.id}`;
          const updateValue = (nextValue: string) =>
            setValues((current) => ({ ...current, [input.id]: nextValue }));
          return (
            <div key={input.id} className="block min-w-0 space-y-1.5">
              {input.control === "slider" ? (
                <>
                  <label htmlFor={`${inputId}-slider`} className="block text-[12px] font-medium text-neutral-700">
                    {input.label}
                  </label>
                  <input
                    id={`${inputId}-slider`}
                    type="range"
                    aria-label={`${input.label} slider`}
                    value={value}
                    min={input.min}
                    max={input.max}
                    step={input.step ?? "any"}
                    onChange={(event) => updateValue(event.target.value)}
                    className="w-full accent-neutral-800"
                  />
                  <label htmlFor={`${inputId}-number`} className="sr-only">
                    {input.label} value
                  </label>
                  <input
                    id={`${inputId}-number`}
                    type="number"
                    inputMode="decimal"
                    value={value}
                    min={input.min}
                    max={input.max}
                    step={input.step ?? "any"}
                    onChange={(event) => updateValue(event.target.value)}
                    className="ripple-calculator-input w-full border-0 border-b border-neutral-300 bg-transparent px-0 py-2 text-[15px] tabular-nums text-neutral-900 outline-none transition-colors focus:border-neutral-800 focus:ring-0"
                  />
                </>
              ) : (
                <label className="block space-y-1.5">
                  <span className="block text-[12px] font-medium text-neutral-700">{input.label}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={value}
                    min={input.min}
                    max={input.max}
                    step={input.step ?? "any"}
                    onChange={(event) => updateValue(event.target.value)}
                    className="ripple-calculator-input w-full border-0 border-b border-neutral-300 bg-transparent px-0 py-2 text-[15px] tabular-nums text-neutral-900 outline-none transition-colors focus:border-neutral-800 focus:ring-0"
                  />
                  <span className="sr-only">Range {input.min} to {input.max}</span>
                </label>
              )}
            </div>
          );
        })}
      </div>
      <div
        className="flex flex-wrap items-baseline justify-between gap-2 border-t border-neutral-200/70 pt-3"
        aria-live="polite"
      >
        <span className="text-[12px] font-medium text-neutral-600">{data.resultLabel}</span>
        {result === null ? (
          <span className="text-[13px] text-rose-700" role="status">
            Enter values within the shown ranges.
          </span>
        ) : (
          <output className="font-serif text-[24px] tabular-nums tracking-tight text-neutral-950">
            {new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(result)}
          </output>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={isAtDefaults}
          onClick={() => {
            setValues(defaults);
            setStatusMessage("Calculator reset to defaults.");
          }}
          aria-label="Reset calculator inputs"
          className="inline-flex min-h-8 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
        >
          <RotateCcw size={12} strokeWidth={2} aria-hidden="true" />
          <span>Reset</span>
        </button>
        {result !== null ? (
          <button
            type="button"
            aria-label="Copy calculation result"
            onClick={async () => {
              const formatted = new Intl.NumberFormat(undefined, {
                maximumFractionDigits: 2,
              }).format(result);
              const inputsSummary = data.inputs
                .map((input) => `${input.label}: ${values[input.id] ?? ""}`)
                .join(", ");
              const text = `${data.title}: ${data.resultLabel} = ${formatted} (${inputsSummary})`;
              try {
                if (!navigator?.clipboard?.writeText) throw new Error("Clipboard unavailable");
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setStatusMessage("Copied calculation result.");
                window.setTimeout(() => setCopied(false), 2000);
              } catch {
                setStatusMessage("Couldn't copy calculation result.");
              }
            }}
            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-700"
          >
            {copied ? (
              <Check size={12} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Copy size={12} strokeWidth={2} aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Copy result"}</span>
          </button>
        ) : null}
        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {statusMessage}
        </span>
      </div>
    </section>
  );
};

function initialCalculatorDefaults(data: RippleCalculatorPayload): Record<string, string> {
  return Object.fromEntries(
    data.inputs.map((input) => [input.id, String(input.initialValue)])
  );
}

function readCalculatorValues(
  data: RippleCalculatorPayload,
  stateKey: string | undefined
): Record<string, string> {
  const defaults = initialCalculatorDefaults(data);
  const saved = readInteractiveUiState(stateKey);
  if (!saved || typeof saved !== "object" || !("values" in saved)) return defaults;
  const savedValues = saved.values;
  if (!savedValues || typeof savedValues !== "object") return defaults;
  for (const input of data.inputs) {
    const value = (savedValues as Record<string, unknown>)[input.id];
    if (typeof value !== "string" || value.trim() === "") continue;
    const numericValue = Number(value);
    if (Number.isFinite(numericValue) && numericValue >= input.min && numericValue <= input.max) {
      defaults[input.id] = value;
    }
  }
  return defaults;
}
