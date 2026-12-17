import { Plus } from "lucide-react";
import { AppView } from "../types";
import { UiStrings } from "../data/i18n";

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onNewConversation: () => void;
  strings: UiStrings;
}

export function TopBar({
  activeView,
  onSelectView,
  onNewConversation,
  strings,
}: TopBarProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: "translate", label: strings.navTranslate },
    { id: "history", label: strings.navHistory },
    { id: "cards", label: strings.navCards },
  ];

  return (
    <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1522] transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectView("translate")}
          className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
        >
          {strings.brandName}
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`min-h-[44px] px-1 text-sm sm:text-base font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  active
                    ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewConversation}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-blue-600 dark:text-white hover:bg-slate-800 dark:hover:bg-blue-500 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{strings.newConversation}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
