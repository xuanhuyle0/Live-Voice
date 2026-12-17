import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { ArrowDown, ArrowUp, Download, Eye, EyeOff, Layers } from "lucide-react";
import { SvgLayerInfo, UiLang } from "../types";
import { UiStrings } from "../data/i18n";
import { getLanguageByCode } from "../data/languages";

interface PhraseCardStudioProps {
  langA: string;
  langB: string;
  uiLang: UiLang;
  strings: UiStrings;
}

interface TextNodeEntry {
  index: number;
  text: string;
}

const DEFAULT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <g id="layer-background" data-layer-name="Background">
    <rect x="16" y="16" width="608" height="368" rx="28" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="4" />
  </g>
  <g id="layer-illustration" data-layer-name="Illustration">
    <circle cx="112" cy="120" r="46" fill="#2563EB" />
    <path d="M95 120h34M112 103v34" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" />
  </g>
  <g id="layer-primary-text" data-layer-name="Primary Phrase">
    <text x="190" y="114" font-family="Plus Jakarta Sans, sans-serif" font-size="30" font-weight="700" fill="#0F172A">Tôi cần giúp đỡ</text>
    <text x="190" y="150" font-family="DM Sans, sans-serif" font-size="18" font-weight="500" fill="#475569">Tiếng Việt</text>
  </g>
  <g id="layer-translated-text" data-layer-name="Translated Phrase">
    <line x1="56" y1="212" x2="584" y2="212" stroke="#CBD5E1" stroke-width="2" />
    <text x="56" y="276" font-family="Plus Jakarta Sans, Noto Sans KR, sans-serif" font-size="34" font-weight="700" fill="#1E3A8A">도움이 필요합니다 · I need help</text>
    <text x="56" y="322" font-family="DM Sans, sans-serif" font-size="18" font-weight="500" fill="#475569">한국어 / English</text>
  </g>
</svg>`;

export function PhraseCardStudio({
  langA,
  langB,
  uiLang,
  strings,
}: PhraseCardStudioProps) {
  const [topic, setTopic] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [svgMarkup, setSvgMarkup] = useState<string>(() =>
    DOMPurify.sanitize(DEFAULT_SVG, { USE_PROFILES: { svg: true } })
  );
  const [layers, setLayers] = useState<SvgLayerInfo[]>([]);
  const [textEntries, setTextEntries] = useState<TextNodeEntry[]>([]);
  const [accentColor, setAccentColor] = useState("#EFF6FF");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const svgContainerRef = useRef<HTMLDivElement | null>(null);

  const syncMetadataFromSvg = (rawSvg: string) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg, "image/svg+xml");
    const svgEl = doc.querySelector("svg");
    if (!svgEl) return;

    const groupEls = Array.from(svgEl.children).filter(
      (el) => el.tagName.toLowerCase() === "g"
    );

    const parsedLayers: SvgLayerInfo[] = groupEls.map((g, idx) => {
      const id = g.getAttribute("id") || `layer-${idx + 1}`;
      if (!g.getAttribute("id")) g.setAttribute("id", id);
      const label =
        g.getAttribute("data-layer-name") ||
        id.replace(/^layer-/, "").replace(/-/g, " ");
      const hidden = g.getAttribute("display") === "none";
      return { id, label, visible: !hidden };
    });

    const texts = Array.from(svgEl.querySelectorAll("text")).map((t, idx) => ({
      index: idx,
      text: t.textContent || "",
    }));

    setLayers(parsedLayers);
    setTextEntries(texts);
  };

  useEffect(() => {
    syncMetadataFromSvg(svgMarkup);
  }, [svgMarkup]);

  const mutateSvg = (mutator: (svgEl: SVGSVGElement) => void) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
    const svgEl = doc.querySelector("svg") as SVGSVGElement | null;
    if (!svgEl) return;
    mutator(svgEl);
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const clean = DOMPurify.sanitize(serialized, { USE_PROFILES: { svg: true } });
    setSvgMarkup(clean);
  };

  const handleGenerate = async () => {
    if (!topic.trim() && !primaryText.trim()) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      let resolvedPrimary = primaryText.trim() || topic.trim();
      let resolvedTranslated = translatedText.trim();

      if (!resolvedTranslated) {
        const fastRes = await fetch("/api/translate-fast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: resolvedPrimary,
            sourceLanguage: getLanguageByCode(langA).names.en,
            targetLanguage: getLanguageByCode(langB).names.en,
          }),
        });
        if (fastRes.ok) {
          const fastData = (await fastRes.json()) as { translation?: string };
          resolvedTranslated = fastData.translation || "";
          setTranslatedText(resolvedTranslated);
        }
      }

      const res = await fetch("/api/phrase-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim() || resolvedPrimary,
          primaryText: resolvedPrimary,
          translatedText: resolvedTranslated,
          primaryLang: getLanguageByCode(langA).names[uiLang],
          targetLang: getLanguageByCode(langB).names[uiLang],
        }),
      });
      const data = (await res.json()) as { svg?: string; error?: string };
      if (!res.ok || !data.svg) {
        throw new Error(data.error || "Unable to create card");
      }

      const cleanSvg = DOMPurify.sanitize(data.svg, {
        USE_PROFILES: { svg: true },
      });
      setSvgMarkup(cleanSvg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : strings.connectionError);
    } finally {
      setLoading(false);
    }
  };

  const toggleLayerVisibility = (layerId: string) => {
    mutateSvg((svgEl) => {
      const target = svgEl.querySelector(`#${CSS.escape(layerId)}`);
      if (!target) return;
      const isHidden = target.getAttribute("display") === "none";
      if (isHidden) {
        target.removeAttribute("display");
      } else {
        target.setAttribute("display", "none");
      }
    });
  };

  const moveLayer = (index: number, direction: -1 | 1) => {
    mutateSvg((svgEl) => {
      const groups = Array.from(svgEl.children).filter(
        (el) => el.tagName.toLowerCase() === "g"
      );
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= groups.length) return;
      const current = groups[index];
      const swapWith = groups[targetIdx];
      if (direction === -1) {
        svgEl.insertBefore(current, swapWith);
      } else {
        svgEl.insertBefore(swapWith, current);
      }
    });
  };

  const updateTextNode = (idx: number, newValue: string) => {
    mutateSvg((svgEl) => {
      const texts = Array.from(svgEl.querySelectorAll("text"));
      if (texts[idx]) {
        texts[idx].textContent = newValue;
      }
    });
  };

  const updateBackgroundFill = (hex: string) => {
    setAccentColor(hex);
    mutateSvg((svgEl) => {
      const bgRect =
        svgEl.querySelector("#layer-background rect") ||
        svgEl.querySelector("rect");
      if (bgRect) {
        bgRect.setAttribute("fill", hex);
      }
    });
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "phrase-card.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {strings.cardsTitle}
        </h1>
        <p className="mt-1 text-base text-slate-600 dark:text-slate-400">
          {strings.cardsSubtitle}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm font-medium text-red-800 dark:text-red-200"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: SVG Preview & Prompt Generator */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                {strings.cardTopicLabel}
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={strings.cardTopicPlaceholder}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-base focus:outline-2 focus:outline-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  {strings.cardPrimaryLabel}
                </label>
                <input
                  type="text"
                  value={primaryText}
                  onChange={(e) => setPrimaryText(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  {strings.cardTranslatedLabel}
                </label>
                <input
                  type="text"
                  value={translatedText}
                  onChange={(e) => setTranslatedText(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={loading || (!topic.trim() && !primaryText.trim())}
                onClick={() => void handleGenerate()}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm sm:text-base transition-colors disabled:opacity-50"
              >
                {loading ? strings.generatingCard : strings.generateCard}
              </button>

              <button
                type="button"
                onClick={handleDownloadSvg}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{strings.exportSvg}</span>
              </button>
            </div>
          </div>

          <div
            ref={svgContainerRef}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-6 [&_svg]:w-full [&_svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>

        {/* Right: Editable Layers & Inline Text Controls */}
        <div className="lg:col-span-5 space-y-5">
          {/* Layer Order & Visibility */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {strings.layersTitle}
              </h2>
            </div>

            <div className="space-y-2">
              {layers.map((layer, idx) => (
                <div
                  key={layer.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2"
                >
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                    {layer.label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveLayer(idx, -1)}
                      disabled={idx === 0}
                      aria-label={strings.moveUp}
                      className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayer(idx, 1)}
                      disabled={idx === layers.length - 1}
                      aria-label={strings.moveDown}
                      className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLayerVisibility(layer.id)}
                      className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
                    >
                      {layer.visible ? (
                        <Eye className="w-4 h-4" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Text Editing */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {strings.editTextTitle}
            </h2>
            <div className="space-y-2.5">
              {textEntries.map((entry) => (
                <input
                  key={entry.index}
                  type="text"
                  value={entry.text}
                  onChange={(e) => updateTextNode(entry.index, e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                />
              ))}
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {strings.layerColorLabel}
              </label>
              <div className="flex items-center gap-2">
                {["#EFF6FF", "#F0FDF4", "#FEF3C7", "#FFF1F2", "#F8FAFC"].map(
                  (swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => updateBackgroundFill(swatch)}
                      aria-label={swatch}
                      className={`w-8 h-8 rounded-lg border ${
                        accentColor === swatch
                          ? "border-blue-600 ring-2 ring-blue-500/40"
                          : "border-slate-300"
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  )
                )}
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => updateBackgroundFill(e.target.value)}
                  className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer bg-transparent"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
