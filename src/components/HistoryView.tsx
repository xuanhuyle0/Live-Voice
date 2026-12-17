import { useState } from "react";
import { FileDown, Trash2, Volume2, ArrowRight, ShieldCheck } from "lucide-react";
import { DialogueSession, DialogueTurn, UiLang } from "../types";
import { UiStrings } from "../data/i18n";
import { getLanguageByCode } from "../data/languages";
import { exportSessionToPdf } from "../utils/pdfExport";
import { playWavBase64 } from "../utils/audio";

interface HistoryViewProps {
  sessions: DialogueSession[];
  uiLang: UiLang;
  strings: UiStrings;
  isAnonymous: boolean;
  onOpenSession: (session: DialogueSession) => void;
  onDeleteSession: (id: string) => void;
}

export function HistoryView({
  sessions,
  uiLang,
  strings,
  isAnonymous,
  onOpenSession,
  onDeleteSession,
}: HistoryViewProps) {
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);

  const handleExport = async (session: DialogueSession) => {
    setExportingId(session.id);
    try {
      await exportSessionToPdf(session, uiLang);
    } finally {
      setExportingId(null);
    }
  };

  const handleReplay = async (turn: DialogueTurn) => {
    setReplayingId(turn.id);
    try {
      const targetMeta = getLanguageByCode(turn.targetLang);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: turn.translatedText,
          languageCode: targetMeta.ttsLocale,
          voiceName: turn.speakerSide === "A" ? "Kore" : "Puck",
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { audioBase64: string };
      await playWavBase64(data.audioBase64);
    } finally {
      setReplayingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {strings.historyTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {strings.savedLocallyNote}
          </p>
        </div>
      </div>

      {isAnonymous && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-4 py-3 flex items-center gap-3 text-sm font-medium text-slate-800 dark:text-slate-200">
          <ShieldCheck className="w-5 h-5 shrink-0" />
          <span>{strings.anonymousNotice}</span>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center space-y-2">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {strings.historyEmptyTitle}
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            {strings.historyEmptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const langALabel = getLanguageByCode(session.langA).nativeName;
            const langBLabel = getLanguageByCode(session.langB).nativeName;
            const previewTurns = session.turns.slice(-3);

            return (
              <article
                key={session.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                      {session.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                        {langALabel} ↔ {langBLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {session.turns.length} {strings.turnsCount}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(session.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExport(session)}
                      disabled={exportingId === session.id}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                    >
                      <FileDown className="w-4 h-4 shrink-0" />
                      <span>
                        {exportingId === session.id ? "..." : strings.exportPdf}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenSession(session)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                    >
                      <span>{strings.openSession}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={strings.deleteSession}
                      className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 inline-flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {previewTurns.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    {previewTurns.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-500 dark:text-slate-400 truncate">
                            {t.sourceText}
                          </p>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {t.translatedText}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={replayingId === t.id}
                          onClick={() => void handleReplay(t)}
                          aria-label={strings.replayAudio}
                          className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
