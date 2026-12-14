"use client";

// The snow-day tool itself: a ZIP code in, tomorrow's chance out. This island
// owns every moment between those two — arrival (the input, quiet), invalid
// (the error next to the control that caused it), working (the stage running
// now, shown where the result will land) and answered (the verdict, the five
// factor gauges, the next school days). The page passes the words in as props.
import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { ToolFrame, Field, PrimaryAction } from "@/components/Layout";
import {
  capabilityRunners,
} from "@/lib/capabilities";
import {
  ZipNotFoundError,
  type SnowDayResult,
  type Stage,
} from "@/lib/snowday";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";

type Strings = ReturnType<typeof uiStringsFor>;

const FACTOR_LABEL = {
  snowfall: "factorSnowfall",
  timing: "factorTiming",
  temperature: "factorTemperature",
  ice: "factorIce",
  wind: "factorWind",
} as const;

type ToolFactorKey = keyof typeof FACTOR_LABEL;

// The working moment reads as progress: the bar fills stage by stage so the
// visitor can see how far along the check is, not just that it is running.
const STAGE_VALUE: Record<Stage, number> = { locating: 15, forecast: 55, weighing: 88 };

export default function SnowDayTool({ strings }: { strings: Strings }) {
  const [zip, setZip] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "success">("idle");
  const [stage, setStage] = useState<Stage>("locating");
  const [result, setResult] = useState<SnowDayResult | null>(null);
  const [error, setError] = useState<"invalid" | "notfound" | "network" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const ready = /^\d{5}$/.test(zip);

  function stageLine(): string {
    if (stage === "locating") return strings.workingLocating;
    if (stage === "forecast") return strings.workingForecast;
    return strings.workingWeighing;
  }

  async function run(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (status === "working") return;
    if (!ready) {
      setError("invalid");
      setStatus("idle");
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setResult(null);
    setStage("locating");
    setStatus("working");
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    try {
      const outcome = await capabilityRunners["snow-day-chance"](
        { zip },
        { params: {}, onStage: (stage) => setStage(stage as Stage) },
      );
      if (outcome.status !== "success" || !outcome.payload) {
        setStatus("idle");
        setError(outcome.status === "empty" ? "notfound" : "network");
        inputRef.current?.focus();
        return;
      }
      setResult(outcome.payload as SnowDayResult);
      setStatus("success");
    } catch {
      setStatus("idle");
      setError("network");
      inputRef.current?.focus();
    }
  }

  const errorText =
    error === "invalid"
      ? strings.invalidZip
      : error === "notfound"
        ? strings.zipNotFound
        : error === "network"
          ? strings.networkError
          : null;

  const frameState =
    status === "success" ? "result" : status === "working" ? "working" : error ? "error" : "idle";
  const errorCode =
    error === "invalid"
      ? "invalid_zip"
      : error === "notfound"
        ? "zip_not_found"
        : error
          ? "network"
          : undefined;

  return (
    <div
      data-capability="snow-day-chance"
      data-operation="snow-day-chance"
      data-state={frameState}
      aria-busy={status === "working" ? true : undefined}
    >
      <ToolFrame
      id="snow-day-tool"
      label={strings.toolLabel}
      state={frameState}
      error={errorCode}
      input={
        <form onSubmit={run} noValidate>
          <Field label={strings.zipLabel} htmlFor="snowday-zip">
            <div className="ss-zip-row">
              <input
                id="snowday-zip"
                name="zip"
                data-tool-input="zip"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
                placeholder={strings.zipPlaceholder}
                value={zip}
                onChange={(event) => {
                  setZip(event.target.value.replace(/\D/g, "").slice(0, 5));
                  if (error) setError(null);
                }}
                ref={inputRef}
              />
              <button
                type="button"
                className="chip"
                onClick={() => {
                  setZip("14201");
                  setError(null);
                  inputRef.current?.focus();
                }}
              >
                {strings.tryExample}
              </button>
            </div>
          </Field>
          <p className="ss-hint">{strings.zipHint}</p>
          <div className="capability-actions">
            <PrimaryAction type="submit" className="primary" data-notready={!ready || status === "working" ? "true" : undefined}>
              {status === "working"
                ? strings.primaryWorking
                : ready
                  ? strings.primaryReady
                  : strings.primaryNotReady}
            </PrimaryAction>
          </div>
          {errorText ? (
            <p className="ss-error-line" role="alert" data-tool-error data-tool-output>
              {error === "notfound"
                ? formatMessage(strings.zipNotFound, { zip: zip.trim() })
                : errorText}
            </p>
          ) : null}
        </form>
      }
      result={
        status === "idle" && !result ? undefined : (
          <div className="ss-result" aria-live="polite" ref={resultRef}>
            {status === "working" ? (
              <div className="working">
                <p className="working-label" role="status">
                  {stageLine()}
                </p>
                <div
                  className="working-bar"
                  role="progressbar"
                  aria-label={strings.workingBarLabel}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={STAGE_VALUE[stage]}
                >
                  <span
                    className="working-fill"
                    style={{ "--w": `${STAGE_VALUE[stage]}%` } as CSSProperties}
                  />
                </div>
              </div>
            ) : result ? (
              <div data-tool-output>
                <p className="result-title">{strings.resultTitle}</p>
                <div className="verdict">
                  <span className="verdict-number">
                    {result.pct}
                    <span className="verdict-number-sign">%</span>
                  </span>
                  <strong className="verdict-sentence">
                    {strings[result.bandKey as keyof Strings] as string}
                  </strong>
                </div>
                <p className="place">{formatMessage(strings.placeLine, { place: result.place })}</p>
                <ul className="factors">
                  {result.factors.map((factor) => {
                    const name = strings[
                      FACTOR_LABEL[factor.key as ToolFactorKey]
                    ] as string;
                    const word = strings[factor.wordKey as keyof Strings] as string;
                    return (
                      <li className="factor" key={factor.key}>
                        <span className="factor-name">{name}</span>
                        <span
                          className="gauge"
                          role="meter"
                          aria-valuenow={factor.score}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={formatMessage(strings.gaugeFactorLabel, {
                            factor: name,
                            word,
                            score: factor.score,
                          })}
                        >
                          <span
                            className="fill"
                            style={{ "--w": `${factor.score}%` } as CSSProperties}
                          />
                        </span>
                        <span className="factor-val">
                          {word}
                          {factor.val ? ` · ${factor.val}` : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="forecast-time">
                  {formatMessage(strings.forecastTime, { time: result.forecastIssued })}
                </p>
                {result.week.length ? (
                  <ul className="week">
                    {result.week.map((day) => (
                      <li
                        className="day"
                        key={day.label}
                        aria-label={formatMessage(strings.weekDayLabel, {
                          day: day.label,
                          pct: day.pct,
                        })}
                      >
                        <span>{day.label}</span>
                        <b>{day.pct}%</b>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        )
      }
    />
  </div>
  );
}
