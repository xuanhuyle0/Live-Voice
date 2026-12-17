import { useEffect, useRef, useState } from "react";
import {
  ArrowUpDown,
  FileAudio,
  FileDown,
  Mic,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  RotateCw,
  Columns2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  DialogueSession,
  DialogueTurn,
  LayoutMode,
  OutputMode,
  TurnStatus,
  UiLang,
} from "../types";
import { UiStrings } from "../data/i18n";
import { getLanguageByCode } from "../data/languages";
import { LanguageSelector } from "./LanguageSelector";
import { StatusIndicator } from "./StatusIndicator";
import {
  GaplessAudioQueue,
  computeRmsEnergy,
  float32ToPcm16Base64,
  playWavBase64,
} from "../utils/audio";

interface TranslatorWorkspaceProps {
  session: DialogueSession;
  uiLang: UiLang;
  strings: UiStrings;
  outputMode: OutputMode;
  layoutMode: LayoutMode;
  smartVad: boolean;
  isAnonymous: boolean;
  onChangeLangA: (code: string) => void;
  onChangeLangB: (code: string) => void;
  onSwapLanguages: () => void;
  onToggleOutputMode: () => void;
  onToggleLayoutMode: () => void;
  onToggleSmartVad: () => void;
  onAddCompletedTurn: (turn: DialogueTurn) => void;
  onClearSession: () => void;
  onExportPdf: () => void;
}

export function TranslatorWorkspace({
  session,
  uiLang,
  strings,
  outputMode,
  layoutMode,
  smartVad,
  isAnonymous,
  onChangeLangA,
  onChangeLangB,
  onSwapLanguages,
  onToggleOutputMode,
  onToggleLayoutMode,
  onToggleSmartVad,
  onAddCompletedTurn,
  onClearSession,
  onExportPdf,
}: TranslatorWorkspaceProps) {
  const [activeSide, setActiveSide] = useState<"A" | "B" | null>(null);
  const [turnStatus, setTurnStatus] = useState<TurnStatus>("idle");
  const [liveSourceText, setLiveSourceText] = useState("");
  const [liveTranslatedText, setLiveTranslatedText] = useState("");
  const [energyLevel, setEnergyLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // Refs to avoid stale closures inside audio/WebSocket callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioQueueRef = useRef<GaplessAudioQueue>(
    new GaplessAudioQueue(outputMode === "text")
  );
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastVoiceAtRef = useRef<number>(0);
  const sourceAccRef = useRef<string>("");
  const interimSourceRef = useRef<string>("");
  const translatedAccRef = useRef<string>("");
  const activeSideRef = useRef<"A" | "B" | null>(null);
  const smartVadRef = useRef<boolean>(smartVad);
  const outputModeRef = useRef<OutputMode>(outputMode);
  const finishingRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    smartVadRef.current = smartVad;
  }, [smartVad]);

  useEffect(() => {
    outputModeRef.current = outputMode;
    audioQueueRef.current.setMuted(outputMode === "text");
    if (outputMode === "text") {
      audioQueueRef.current.stopAll();
    }
  }, [outputMode]);

  useEffect(() => {
    return () => {
      void cleanupLiveSession();
      void audioQueueRef.current.dispose();
    };
  }, []);

  const cleanupLiveSession = async () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputCtxRef.current && inputCtxRef.current.state !== "closed") {
      await inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
  };

  const appendTextSmart = (current: string, incoming: string): string => {
    const clean = incoming;
    if (!current) return clean.trimStart();
    if (
      clean.startsWith(" ") ||
      current.endsWith(" ") ||
      /^[.,!?;:)\]]/.test(clean)
    ) {
      return current + clean;
    }
    // Check if CJK/Korean/Thai/etc. without space requirement
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(clean.slice(0, 1))) {
      return current + clean;
    }
    return `${current} ${clean}`;
  };

  const startSpeaking = async (side: "A" | "B") => {
    if (activeSideRef.current) return;
    setErrorMsg(null);
    finishingRef.current = false;

    const sourceLang = side === "A" ? session.langA : session.langB;
    const targetLang = side === "A" ? session.langB : session.langA;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;

      const sourceNode = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(2048, 1, 1);
      processorRef.current = processor;

      // Connect through zero-gain node so ScriptProcessor runs without mic feedback
      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;
      sourceNode.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);

      sourceAccRef.current = "";
      interimSourceRef.current = "";
      translatedAccRef.current = "";
      setLiveSourceText("");
      setLiveTranslatedText("");
      setElapsedSec(0);
      setEnergyLevel(0);
      activeSideRef.current = side;
      setActiveSide(side);
      setTurnStatus("speaking");
      startTimeRef.current = Date.now();
      lastVoiceAtRef.current = Date.now();

      timerRef.current = window.setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 250);

      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${wsProtocol}//${window.location.host}/ws/live?mode=translate&targetLang=${encodeURIComponent(
        targetLang
      )}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            text?: string;
            data?: string;
            message?: string;
          };

          if (msg.type === "interimInputTranscript" && msg.text) {
            interimSourceRef.current = msg.text;
            const combined = [sourceAccRef.current, msg.text]
              .filter(Boolean)
              .join(" ")
              .trim();
            setLiveSourceText(combined);
          } else if (msg.type === "inputTranscript" && msg.text) {
            interimSourceRef.current = "";
            sourceAccRef.current = appendTextSmart(
              sourceAccRef.current,
              msg.text
            );
            setLiveSourceText(sourceAccRef.current.trim());
          } else if (msg.type === "outputTranscript" && msg.text) {
            translatedAccRef.current = appendTextSmart(
              translatedAccRef.current,
              msg.text
            );
            setLiveTranslatedText(translatedAccRef.current.trim());
            if (!finishingRef.current) {
              setTurnStatus("translating");
            }
          } else if (msg.type === "audio" && msg.data) {
            if (outputModeRef.current === "speaker") {
              audioQueueRef.current.enqueuePcmBase64(msg.data);
            }
          } else if (msg.type === "interrupted") {
            audioQueueRef.current.stopAll();
          } else if (msg.type === "error") {
            setErrorMsg(msg.message || strings.connectionError);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setErrorMsg(strings.connectionError);
      };

      processor.onaudioprocess = (e) => {
        if (finishingRef.current || ws.readyState !== WebSocket.OPEN) return;
        const samples = e.inputBuffer.getChannelData(0);
        const rms = computeRmsEnergy(samples);
        setEnergyLevel(rms);

        const now = Date.now();
        if (rms >= 0.0075) {
          lastVoiceAtRef.current = now;
        }

        // Smart VAD: skip redundant pure silence frames after 1.1s hangover to optimize latency & bandwidth
        if (smartVadRef.current && now - lastVoiceAtRef.current > 1100) {
          return;
        }

        const base64 = float32ToPcm16Base64(samples);
        ws.send(JSON.stringify({ type: "audio", audio: base64 }));
      };

      // Also track sourceLang via closure-safe ref usage if needed
      void sourceLang;
    } catch (err) {
      console.error("Microphone error:", err);
      setErrorMsg(strings.micPermissionError);
      activeSideRef.current = null;
      setActiveSide(null);
      setTurnStatus("idle");
      await cleanupLiveSession();
    }
  };

  const finishSpeaking = async () => {
    const side = activeSideRef.current;
    if (!side || finishingRef.current) return;
    finishingRef.current = true;
    setTurnStatus("translating");

    // Stop mic capture first
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputCtxRef.current && inputCtxRef.current.state !== "closed") {
      await inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // Flush trailing audio in Live API
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "audioStreamEnd" }));
      await new Promise((r) => setTimeout(r, 800));
    }

    const durationMs = Date.now() - startTimeRef.current;
    const sourceLang = side === "A" ? session.langA : session.langB;
    const targetLang = side === "A" ? session.langB : session.langA;

    const finalSource = [sourceAccRef.current, interimSourceRef.current]
      .filter(Boolean)
      .join(" ")
      .trim();
    let finalTranslated = translatedAccRef.current.trim();

    // Close WebSocket now that flush window is done
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    // If we captured spoken source text, run low-latency stabilization pass when translation is empty or short
    if (finalSource && !finalTranslated) {
      try {
        const resp = await fetch("/api/translate-fast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: finalSource,
            sourceLanguage: getLanguageByCode(sourceLang).names.en,
            targetLanguage: getLanguageByCode(targetLang).names.en,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { translation?: string };
          if (data.translation) {
            finalTranslated = data.translation.trim();
            setLiveTranslatedText(finalTranslated);
          }
        }
      } catch {
        // ignore fallback error
      }
    }

    if (finalSource || finalTranslated) {
      const completedTurn: DialogueTurn = {
        id: crypto.randomUUID(),
        speakerSide: side,
        sourceLang,
        targetLang,
        sourceText: finalSource || "—",
        translatedText: finalTranslated || "—",
        timestamp: Date.now(),
        durationMs,
        status: "completed",
      };
      onAddCompletedTurn(completedTurn);
    }

    setTurnStatus("completed");
    activeSideRef.current = null;
    setActiveSide(null);
    finishingRef.current = false;

    // Keep the animated completed checkmark visible briefly before settling back to idle
    window.setTimeout(() => {
      setTurnStatus((prev) => (prev === "completed" ? "idle" : prev));
    }, 2400);
  };

  const handleReplayTurn = async (turn: DialogueTurn) => {
    if (!turn.translatedText || turn.translatedText === "—") return;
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
      if (!res.ok) throw new Error("TTS failed");
      const data = (await res.json()) as { audioBase64: string };
      await playWavBase64(data.audioBase64);
    } catch (err) {
      console.error(err);
      setErrorMsg(strings.connectionError);
    } finally {
      setReplayingId(null);
    }
  };

  const handleUploadAudio = async (file: File) => {
    setUploadingAudio(true);
    setErrorMsg(null);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      const audioBase64 = btoa(binary);

      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: file.type || "audio/mp3",
          sourceLanguage: getLanguageByCode(session.langA).names.en,
          targetLanguage: getLanguageByCode(session.langB).names.en,
        }),
      });
      const data = (await res.json()) as {
        transcript?: string;
        translation?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Transcription failed");

      if (data.transcript || data.translation) {
        onAddCompletedTurn({
          id: crypto.randomUUID(),
          speakerSide: "A",
          sourceLang: session.langA,
          targetLang: session.langB,
          sourceText: data.transcript || "—",
          translatedText: data.translation || "—",
          timestamp: Date.now(),
          durationMs: 0,
          status: "completed",
        });
        setLiveSourceText(data.transcript || "");
        setLiveTranslatedText(data.translation || "");
        setTurnStatus("completed");
        window.setTimeout(() => {
          setTurnStatus((prev) => (prev === "completed" ? "idle" : prev));
        }, 2400);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : strings.connectionError);
    } finally {
      setUploadingAudio(false);
    }
  };

  const latestTurn = session.turns[session.turns.length - 1];

  const getPanelDisplayText = (side: "A" | "B") => {
    if (activeSide) {
      if (activeSide === side) {
        return {
          headline: liveSourceText || strings.listeningPrompt,
          subline: liveTranslatedText,
          isLiveSource: true,
        };
      }
      return {
        headline: liveTranslatedText || strings.translatingState,
        subline: liveSourceText,
        isLiveSource: false,
      };
    }

    if (latestTurn) {
      const isSpeaker = latestTurn.speakerSide === side;
      return {
        headline: isSpeaker ? latestTurn.sourceText : latestTurn.translatedText,
        subline: isSpeaker ? latestTurn.translatedText : latestTurn.sourceText,
        isLiveSource: isSpeaker,
      };
    }

    return {
      headline: strings.readyPrompt,
      subline: "",
      isLiveSource: false,
    };
  };

  const renderSpeakerPanel = (side: "A" | "B", rotated = false) => {
    const isSpeakingHere = activeSide === side;
    const isListeningHere = activeSide !== null && activeSide !== side;
    const langCode = side === "A" ? session.langA : session.langB;
    const display = getPanelDisplayText(side);

    const panelStatus: TurnStatus = isSpeakingHere
      ? turnStatus === "translating"
        ? "speaking"
        : turnStatus
      : isListeningHere
      ? liveTranslatedText
        ? "translating"
        : "speaking"
      : turnStatus === "completed"
      ? "completed"
      : "idle";

    return (
      <section
        aria-label={side === "A" ? strings.speakerLabelA : strings.speakerLabelB}
        className={`rounded-2xl border transition-colors p-5 sm:p-7 flex flex-col justify-between gap-5 min-h-[270px] sm:min-h-[300px] ${
          rotated ? "rotate-180" : ""
        } ${
          isSpeakingHere
            ? "border-blue-600 dark:border-blue-400 bg-blue-50/40 dark:bg-blue-950/20"
            : isListeningHere
            ? "border-amber-400/80 dark:border-amber-500/50 bg-white dark:bg-[#111827]"
            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]"
        }`}
      >
        {/* Top Row: Language Selector + Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <LanguageSelector
            value={langCode}
            onChange={side === "A" ? onChangeLangA : onChangeLangB}
            uiLang={uiLang}
            strings={strings}
            label={side === "A" ? strings.speakerLabelA : strings.speakerLabelB}
            disabled={activeSide !== null}
          />

          <div className="flex items-center gap-3">
            {isSpeakingHere && (
              <span className="font-mono tabular-nums text-sm font-semibold text-blue-700 dark:text-blue-300">
                {String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:
                {String(elapsedSec % 60).padStart(2, "0")}
              </span>
            )}
            <StatusIndicator
              status={panelStatus}
              energyLevel={energyLevel}
              strings={strings}
            />
          </div>
        </div>

        {/* Center Live Caption / Translation Display */}
        <div className="flex-1 flex flex-col justify-center py-2">
          <p
            className={`font-display leading-snug break-words ${
              latestTurn || activeSide
                ? "text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white"
                : "text-lg sm:text-xl font-medium text-slate-500 dark:text-slate-400"
            }`}
          >
            {display.headline}
          </p>
          {display.subline && (
            <p className="mt-3 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              {display.subline}
            </p>
          )}
        </div>

        {/* Bottom Touch-Friendly Mic Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          {!isSpeakingHere ? (
            <button
              type="button"
              disabled={activeSide !== null && activeSide !== side}
              onClick={() => void startSpeaking(side)}
              className="relative min-h-[56px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{strings.speakButton}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void finishSpeaking()}
              className="relative min-h-[56px] px-7 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white font-bold text-base sm:text-lg inline-flex items-center justify-center gap-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              <span
                className="absolute inset-0 rounded-xl border-2 border-emerald-400 animate-pulse-ring pointer-events-none"
                aria-hidden="true"
              />
              <Square className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{strings.finishSpeaking}</span>
            </button>
          )}

          {latestTurn &&
            latestTurn.speakerSide !== side &&
            activeSide === null && (
              <button
                type="button"
                disabled={replayingId === latestTurn.id}
                onClick={() => void handleReplayTurn(latestTurn)}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {replayingId === latestTurn.id ? "..." : strings.replayAudio}
                </span>
              </button>
            )}
        </div>
      </section>
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Workspace Quick Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          {/* Speaker vs Text-Only Mode */}
          <button
            type="button"
            onClick={onToggleOutputMode}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
              outputMode === "speaker"
                ? "border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-200"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            }`}
          >
            {outputMode === "speaker" ? (
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {outputMode === "speaker"
                ? strings.speakerMode
                : strings.textOnlyMode}
            </span>
          </button>

          {/* Face-to-Face Flip vs Standard Layout */}
          <button
            type="button"
            onClick={onToggleLayoutMode}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            {layoutMode === "flip" ? (
              <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Columns2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {layoutMode === "flip"
                ? strings.flipLayout
                : strings.standardLayout}
            </span>
          </button>

          {/* Smart Speech Detection (VAD) */}
          <button
            type="button"
            onClick={onToggleSmartVad}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
              smartVad
                ? "border-emerald-600/60 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/50 dark:bg-emerald-950/40 dark:text-emerald-200"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{strings.smartVadLabel}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadAudio(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={uploadingAudio || activeSide !== null}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50"
          >
            <FileAudio className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {uploadingAudio ? strings.transcribingAudio : strings.uploadAudio}
            </span>
          </button>

          {session.turns.length > 0 && (
            <button
              type="button"
              onClick={onExportPdf}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{strings.exportPdf}</span>
            </button>
          )}
        </div>
      </div>

      {/* Anonymous Privacy Notice */}
      {isAnonymous && (
        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-4 py-3 flex items-center gap-3 text-sm font-medium text-slate-800 dark:text-slate-200">
          <ShieldCheck className="w-5 h-5 text-slate-700 dark:text-slate-300 shrink-0" />
          <span>{strings.anonymousNotice}</span>
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 flex items-center justify-between gap-4 text-sm font-medium text-red-800 dark:text-red-200"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* Dual-Speaker Main Area */}
      {layoutMode === "flip" ? (
        <div className="space-y-3">
          {/* Top Speaker B (Flipped 180 deg for Face-to-Face listener across the table) */}
          {renderSpeakerPanel("B", true)}

          {/* Center Swap & Action Divider */}
          <div className="flex items-center justify-center gap-3 py-1">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <button
              type="button"
              disabled={activeSide !== null}
              onClick={onSwapLanguages}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors disabled:opacity-40"
            >
              <ArrowUpDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{strings.swapLanguages}</span>
            </button>
            {session.turns.length > 0 && (
              <button
                type="button"
                disabled={activeSide !== null}
                onClick={onClearSession}
                aria-label={strings.clearSession}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{strings.clearSession}</span>
              </button>
            )}
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* Bottom Speaker A (Upright) */}
          {renderSpeakerPanel("A", false)}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {renderSpeakerPanel("A", false)}
            {renderSpeakerPanel("B", false)}
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={activeSide !== null}
              onClick={onSwapLanguages}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <ArrowUpDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{strings.swapLanguages}</span>
            </button>
            {session.turns.length > 0 && (
              <button
                type="button"
                disabled={activeSide !== null}
                onClick={onClearSession}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{strings.clearSession}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean Conversation Transcript Log */}
      {session.turns.length > 0 && (
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {session.turns
            .slice()
            .reverse()
            .map((turn) => (
              <div
                key={turn.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span className="font-sans font-semibold text-slate-700 dark:text-slate-200">
                      {turn.speakerSide === "A"
                        ? strings.speakerLabelA
                        : strings.speakerLabelB}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {getLanguageByCode(turn.sourceLang).nativeName} →{" "}
                      {getLanguageByCode(turn.targetLang).nativeName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(turn.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-base text-slate-600 dark:text-slate-300">
                    {turn.sourceText}
                  </p>
                  <p className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    {turn.translatedText}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={replayingId === turn.id}
                  onClick={() => void handleReplayTurn(turn)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-2 shrink-0 self-start transition-colors"
                >
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {replayingId === turn.id ? "..." : strings.replayAudio}
                  </span>
                </button>
              </div>
            ))}
        </section>
      )}
    </div>
  );
}
