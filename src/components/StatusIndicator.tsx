import { TurnStatus } from "../types";
import { UiStrings } from "../data/i18n";

interface StatusIndicatorProps {
  status: TurnStatus;
  energyLevel?: number; // 0 to 1
  strings: UiStrings;
}

export function StatusIndicator({
  status,
  energyLevel = 0.4,
  strings,
}: StatusIndicatorProps) {
  if (status === "idle") {
    return null;
  }

  if (status === "speaking") {
    const boost = Math.min(1, Math.max(0.25, energyLevel * 5));
    const bars = [0.55, 0.9, 1, 0.85, 0.5];
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-3 text-blue-700 dark:text-blue-300 font-semibold text-sm sm:text-base"
      >
        <span className="inline-flex items-center gap-1 h-5" aria-hidden="true">
          {bars.map((scale, idx) => (
            <span
              key={idx}
              className="w-1 rounded-full bg-blue-600 dark:bg-blue-400 animate-wave-bar"
              style={{
                height: `${Math.round(16 * scale * (0.6 + boost * 0.4)) + 4}px`,
                animationDelay: `${idx * 110}ms`,
              }}
            />
          ))}
        </span>
        <span>{strings.listeningPrompt}</span>
      </div>
    );
  }

  if (status === "translating") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-2.5 text-amber-700 dark:text-amber-300 font-semibold text-sm sm:text-base"
      >
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          <span
            className="w-2 h-2 rounded-full bg-amber-600 dark:bg-amber-400 animate-translate-dot"
            style={{ animationDelay: "0ms" }}
          />
          <span
            className="w-2 h-2 rounded-full bg-amber-600 dark:bg-amber-400 animate-translate-dot"
            style={{ animationDelay: "180ms" }}
          />
          <span
            className="w-2 h-2 rounded-full bg-amber-600 dark:bg-amber-400 animate-translate-dot"
            style={{ animationDelay: "360ms" }}
          />
        </span>
        <span>{strings.translatingState}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-sm sm:text-base animate-check-pop"
    >
      <span className="w-6 h-6 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white inline-flex items-center justify-center shrink-0">
        <svg
          className="w-3.5 h-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 13l4 4L19 7" className="animate-check-stroke" />
        </svg>
      </span>
      <span>{strings.completedState}</span>
    </div>
  );
}
