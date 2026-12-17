import { useMemo, useState } from "react";
import { ChevronDown, Search, X, Check } from "lucide-react";
import { LANGUAGES, getLanguageByCode } from "../data/languages";
import { UiLang } from "../types";
import { UiStrings } from "../data/i18n";

interface LanguageSelectorProps {
  value: string;
  onChange: (code: string) => void;
  uiLang: UiLang;
  strings: UiStrings;
  label?: string;
  disabled?: boolean;
}

export function LanguageSelector({
  value,
  onChange,
  uiLang,
  strings,
  label,
  disabled = false,
}: LanguageSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const current = getLanguageByCode(value);

  const pinned = useMemo(() => LANGUAGES.filter((l) => l.pinned), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.names.vi.toLowerCase().includes(q) ||
        l.names.en.toLowerCase().includes(q) ||
        l.names.ko.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelect = (code: string) => {
    onChange(code);
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-label={label ? `${label}: ${current.names[uiLang]}` : current.names[uiLang]}
        className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-blue-500 dark:hover:border-blue-400 inline-flex items-center justify-between gap-3 text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <div className="min-w-0">
          {label && (
            <span className="block text-xs text-slate-500 dark:text-slate-400 font-medium leading-tight">
              {label}
            </span>
          )}
          <span className="block text-base sm:text-lg font-bold truncate leading-snug">
            {current.nativeName}
            <span className="ml-2 text-sm font-normal text-slate-500 dark:text-slate-400">
              {current.names[uiLang]}
            </span>
          </span>
        </div>
        <ChevronDown className="w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={strings.selectLanguage}
            className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {strings.selectLanguage}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-4">
              <div className="relative">
                <Search
                  className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={strings.searchLanguage}
                  className="w-full min-h-[48px] pl-11 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-base focus:outline-2 focus:outline-blue-600"
                />
              </div>

              {!query.trim() && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {strings.pinnedLanguages}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {pinned.map((lang) => {
                      const active = lang.code === value;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => handleSelect(lang.code)}
                          className={`min-h-[52px] px-3 py-2 rounded-xl border text-left transition-colors ${
                            active
                              ? "border-blue-600 bg-blue-50 text-blue-900 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-100"
                              : "border-slate-200 dark:border-slate-700 hover:border-blue-400 text-slate-900 dark:text-slate-100"
                          }`}
                        >
                          <span className="block font-bold text-sm sm:text-base truncate">
                            {lang.nativeName}
                          </span>
                          <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                            {lang.names[uiLang]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="overflow-y-auto p-3 sm:p-4 space-y-1">
              <p className="px-2 pb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {strings.allLanguages} ({filtered.length})
              </p>
              {filtered.map((lang) => {
                const active = lang.code === value;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleSelect(lang.code)}
                    className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                      active
                        ? "bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-100 font-semibold"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-base font-semibold">
                        {lang.nativeName}
                      </span>
                      <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">
                        {lang.names[uiLang]}
                      </span>
                    </div>
                    {active && (
                      <Check className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
