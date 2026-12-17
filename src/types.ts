export type UiLang = "vi" | "en" | "ko";

export type OutputMode = "speaker" | "text";

export type LayoutMode = "flip" | "standard";

export type AppView = "translate" | "history" | "cards";

export type TurnStatus = "idle" | "speaking" | "translating" | "completed";

export interface LanguageOption {
  code: string;
  ttsLocale: string;
  nativeName: string;
  names: {
    vi: string;
    en: string;
    ko: string;
  };
  pinned?: boolean;
}

export interface DialogueTurn {
  id: string;
  speakerSide: "A" | "B";
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  timestamp: number;
  durationMs: number;
  status: TurnStatus;
}

export interface DialogueSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  langA: string;
  langB: string;
  turns: DialogueTurn[];
}

export interface AppPreferences {
  uiLang: UiLang;
  theme: "light" | "dark";
  outputMode: OutputMode;
  layoutMode: LayoutMode;
  isAnonymous: boolean;
  smartVad: boolean;
  langA: string;
  langB: string;
}

export interface SvgLayerInfo {
  id: string;
  label: string;
  visible: boolean;
}
