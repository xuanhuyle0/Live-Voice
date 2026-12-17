import { useEffect, useState } from "react";
import { Moon, Shield, ShieldOff, Sun } from "lucide-react";
import {
  AppPreferences,
  AppView,
  DialogueSession,
  DialogueTurn,
  UiLang,
} from "./types";
import { UI_STRINGS } from "./data/i18n";
import { getLanguageByCode } from "./data/languages";
import { TopBar } from "./components/TopBar";
import { TranslatorWorkspace } from "./components/TranslatorWorkspace";
import { HistoryView } from "./components/HistoryView";
import { PhraseCardStudio } from "./components/PhraseCardStudio";
import { exportSessionToPdf } from "./utils/pdfExport";

const PREFS_KEY = "livebridge_prefs_v1";
const SESSIONS_KEY = "livebridge_sessions_v1";

const DEFAULT_PREFS: AppPreferences = {
  uiLang: "vi",
  theme: "light",
  outputMode: "speaker",
  layoutMode: "flip",
  isAnonymous: false,
  smartVad: true,
  langA: "vi",
  langB: "ko",
};

function createEmptySession(langA: string, langB: string): DialogueSession {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    title: `${getLanguageByCode(langA).nativeName} ↔ ${getLanguageByCode(langB).nativeName}`,
    createdAt: now,
    updatedAt: now,
    langA,
    langB,
    turns: [],
  };
}

export default function App() {
  const [prefs, setPrefs] = useState<AppPreferences>(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PREFS;
  });

  const [savedSessions, setSavedSessions] = useState<DialogueSession[]>(() => {
    try {
      const raw = localStorage.getItem(SESSIONS_KEY);
      if (raw) return JSON.parse(raw) as DialogueSession[];
    } catch {
      // ignore
    }
    return [];
  });

  const [activeView, setActiveView] = useState<AppView>("translate");
  const [currentSession, setCurrentSession] = useState<DialogueSession>(() =>
    createEmptySession(prefs.langA, prefs.langB)
  );

  const strings = UI_STRINGS[prefs.uiLang];

  // Sync Tailwind v4 dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = prefs.uiLang;
  }, [prefs.theme, prefs.uiLang]);

  // Persist user preferences
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  // Persist saved sessions only when NOT in anonymous mode
  const persistSessions = (nextSessions: DialogueSession[]) => {
    setSavedSessions(nextSessions);
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(nextSessions));
    } catch {
      // ignore
    }
  };

  const handleAddCompletedTurn = (turn: DialogueTurn) => {
    const nextTurns = [...currentSession.turns, turn];
    const firstTitle =
      currentSession.turns.length === 0 && turn.sourceText !== "—"
        ? turn.sourceText.slice(0, 48)
        : currentSession.title;

    const updatedSession: DialogueSession = {
      ...currentSession,
      title: firstTitle,
      updatedAt: Date.now(),
      turns: nextTurns,
    };

    setCurrentSession(updatedSession);

    if (!prefs.isAnonymous) {
      const exists = savedSessions.some((s) => s.id === updatedSession.id);
      const nextList = exists
        ? savedSessions.map((s) =>
            s.id === updatedSession.id ? updatedSession : s
          )
        : [updatedSession, ...savedSessions];
      persistSessions(nextList);
    }
  };

  const handleNewConversation = () => {
    setCurrentSession(createEmptySession(prefs.langA, prefs.langB));
    setActiveView("translate");
  };

  const handleChangeLangA = (code: string) => {
    setPrefs((p) => ({ ...p, langA: code }));
    setCurrentSession((s) => ({
      ...s,
      langA: code,
      title:
        s.turns.length === 0
          ? `${getLanguageByCode(code).nativeName} ↔ ${getLanguageByCode(s.langB).nativeName}`
          : s.title,
    }));
  };

  const handleChangeLangB = (code: string) => {
    setPrefs((p) => ({ ...p, langB: code }));
    setCurrentSession((s) => ({
      ...s,
      langB: code,
      title:
        s.turns.length === 0
          ? `${getLanguageByCode(s.langA).nativeName} ↔ ${getLanguageByCode(code).nativeName}`
          : s.title,
    }));
  };

  const handleSwapLanguages = () => {
    setPrefs((p) => ({ ...p, langA: p.langB, langB: p.langA }));
    setCurrentSession((s) => ({
      ...s,
      langA: s.langB,
      langB: s.langA,
      title:
        s.turns.length === 0
          ? `${getLanguageByCode(s.langB).nativeName} ↔ ${getLanguageByCode(s.langA).nativeName}`
          : s.title,
    }));
  };

  const handleClearSession = () => {
    setCurrentSession(createEmptySession(prefs.langA, prefs.langB));
  };

  const handleDeleteSavedSession = (id: string) => {
    persistSessions(savedSessions.filter((s) => s.id !== id));
  };

  const handleOpenSavedSession = (session: DialogueSession) => {
    setCurrentSession(session);
    setPrefs((p) => ({ ...p, langA: session.langA, langB: session.langB }));
    setActiveView("translate");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-50 transition-colors">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onNewConversation={handleNewConversation}
        strings={strings}
      />

      {/* Global Accessibility & Privacy Utility Bar */}
      <div className="w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0F1522]/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* UI Language Switcher: VI / EN / KO */}
          <div
            role="group"
            aria-label="Interface language"
            className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 gap-1"
          >
            {(
              [
                { code: "vi", label: "Tiếng Việt" },
                { code: "en", label: "English" },
                { code: "ko", label: "한국어" },
              ] as Array<{ code: UiLang; label: string }>
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setPrefs((p) => ({ ...p, uiLang: opt.code }))}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                  prefs.uiLang === opt.code
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Anonymous Mode Toggle */}
            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({ ...p, isAnonymous: !p.isAnonymous }))
              }
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                prefs.isAnonymous
                  ? "border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-200"
                  : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {prefs.isAnonymous ? (
                <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {prefs.isAnonymous ? strings.anonymousOn : strings.anonymousOff}
              </span>
            </button>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  theme: p.theme === "dark" ? "light" : "dark",
                }))
              }
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              {prefs.theme === "dark" ? (
                <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {prefs.theme === "dark" ? strings.lightMode : strings.darkMode}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1">
        {activeView === "translate" && (
          <TranslatorWorkspace
            session={currentSession}
            uiLang={prefs.uiLang}
            strings={strings}
            outputMode={prefs.outputMode}
            layoutMode={prefs.layoutMode}
            smartVad={prefs.smartVad}
            isAnonymous={prefs.isAnonymous}
            onChangeLangA={handleChangeLangA}
            onChangeLangB={handleChangeLangB}
            onSwapLanguages={handleSwapLanguages}
            onToggleOutputMode={() =>
              setPrefs((p) => ({
                ...p,
                outputMode: p.outputMode === "speaker" ? "text" : "speaker",
              }))
            }
            onToggleLayoutMode={() =>
              setPrefs((p) => ({
                ...p,
                layoutMode: p.layoutMode === "flip" ? "standard" : "flip",
              }))
            }
            onToggleSmartVad={() =>
              setPrefs((p) => ({ ...p, smartVad: !p.smartVad }))
            }
            onAddCompletedTurn={handleAddCompletedTurn}
            onClearSession={handleClearSession}
            onExportPdf={() => void exportSessionToPdf(currentSession, prefs.uiLang)}
          />
        )}

        {activeView === "history" && (
          <HistoryView
            sessions={savedSessions}
            uiLang={prefs.uiLang}
            strings={strings}
            isAnonymous={prefs.isAnonymous}
            onOpenSession={handleOpenSavedSession}
            onDeleteSession={handleDeleteSavedSession}
          />
        )}

        {activeView === "cards" && (
          <PhraseCardStudio
            langA={prefs.langA}
            langB={prefs.langB}
            uiLang={prefs.uiLang}
            strings={strings}
          />
        )}
      </main>
    </div>
  );
}
