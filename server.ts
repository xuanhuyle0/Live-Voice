import "dotenv/config";
import http from "http";
import path from "path";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("GEMINI_API_KEY is not set. Gemini API calls will fail until configured.");
}

// Shared default client for Interactions API (text, fast translation, structured SVG generation)
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Dedicated v1beta client for Gemini Live API (gemini-4-live-translate, gemini-3.5-transcribe-live)
const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Dedicated v1beta client for TTS & pre-recorded Audio Transcription
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

const app = express();
app.use(express.json({ limit: "25mb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

// Low-latency translation / phrase stabilization using gemini-3.5-flash-lite
app.post("/api/translate-fast", async (req, res) => {
  try {
    const { text, sourceLanguage, targetLanguage } = req.body as {
      text?: string;
      sourceLanguage?: string;
      targetLanguage?: string;
    };

    if (!text?.trim() || !targetLanguage) {
      res.status(400).json({ error: "Missing text or targetLanguage." });
      return;
    }

    const prompt = sourceLanguage
      ? `Translate the following ${sourceLanguage} speech transcript naturally and accurately into ${targetLanguage}. Output ONLY the translated text without quotes, notes, or explanations.\n\nTranscript:\n${text.trim()}`
      : `Translate the following spoken text naturally and accurately into ${targetLanguage}. Output ONLY the translated text without quotes, notes, or explanations.\n\nTranscript:\n${text.trim()}`;

    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: prompt,
      generation_config: { thinking_level: "minimal" },
      store: false,
    });

    const translation = (interaction.output_text ?? "").trim();
    res.json({ translation });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Translation failed";
    console.error("/api/translate-fast error:", err);
    res.status(500).json({ error: message });
  }
});

// Single-speaker crisp TTS WAV generation using gemini-3.8-flash-lite-tts
app.post("/api/tts", async (req, res) => {
  try {
    const { text, languageCode, voiceName, style } = req.body as {
      text?: string;
      languageCode?: string;
      voiceName?: string;
      style?: string;
    };

    if (!text?.trim()) {
      res.status(400).json({ error: "Missing text for speech synthesis." });
      return;
    }

    const speechConfigEntry: Record<string, string> = {
      voice: voiceName || "Kore",
    };
    if (languageCode) {
      speechConfigEntry.language = languageCode;
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: text.trim(),
          annotations: [
            {
              type: "speech_metadata",
              style: style || "Clear, warm, natural conversational interpreter",
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [speechConfigEntry],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "No audio returned by TTS model." });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "TTS generation failed";
    console.error("/api/tts error:", err);
    res.status(500).json({ error: message });
  }
});

// Pre-recorded audio transcription + translation using gemini-3.5-transcribe & gemini-3.5-flash-lite
app.post("/api/transcribe", async (req, res) => {
  try {
    const { audioBase64, mimeType, sourceLanguage, targetLanguage } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      sourceLanguage?: string;
      targetLanguage?: string;
    };

    if (!audioBase64 || !mimeType) {
      res.status(400).json({ error: "Missing audioBase64 or mimeType." });
      return;
    }

    const transcribeInteraction = await audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        {
          type: "audio",
          data: audioBase64,
          mime_type: mimeType,
        },
        {
          type: "text",
          text: sourceLanguage
            ? `Transcribe this ${sourceLanguage} audio accurately. Output only the spoken transcript.`
            : "Transcribe this audio accurately. Output only the spoken transcript.",
        },
      ],
      store: false,
    });

    const transcript = (transcribeInteraction.output_text ?? "").trim();
    if (!transcript) {
      res.json({ transcript: "", translation: "" });
      return;
    }

    let translation = "";
    if (targetLanguage) {
      const translateInteraction = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        input: `Translate this spoken transcript accurately into ${targetLanguage}. Output ONLY the translation.\n\n${transcript}`,
        generation_config: { thinking_level: "minimal" },
        store: false,
      });
      translation = (translateInteraction.output_text ?? "").trim();
    }

    res.json({ transcript, translation });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Transcription failed";
    console.error("/api/transcribe error:", err);
    res.status(500).json({ error: message });
  }
});

// Layered Editable SVG Phrase Card generator using gemini-4-hydrogen
app.post("/api/phrase-card", async (req, res) => {
  try {
    const { topic, primaryText, translatedText, primaryLang, targetLang } = req.body as {
      topic?: string;
      primaryText?: string;
      translatedText?: string;
      primaryLang?: string;
      targetLang?: string;
    };

    if (!topic?.trim() && !primaryText?.trim()) {
      res.status(400).json({ error: "Please provide a phrase or topic for the visual card." });
      return;
    }

    const prompt = `Create a clean, minimalist, high-contrast editable SVG communication card (viewBox="0 0 640 400") for real-world communication.
Topic/Context: ${topic || primaryText}
Primary Text (${primaryLang || "Vietnamese"}): ${primaryText || topic}
Translated Text (${targetLang || "English"}): ${translatedText || ""}

Requirements:
1. Return ONLY raw valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">...</svg> code with NO markdown fences and NO explanation.
2. Structure the SVG into 4 clearly named, distinct <g> layers with id and data-layer-name attributes:
   - <g id="layer-background" data-layer-name="Background"> (clean rounded card background + subtle border)
   - <g id="layer-illustration" data-layer-name="Illustration"> (clear minimalist geometric icon/symbol illustrating the concept so any age can understand immediately)
   - <g id="layer-primary-text" data-layer-name="Primary Phrase"> (large legible <text> showing the primary phrase)
   - <g id="layer-translated-text" data-layer-name="Translated Phrase"> (clear <text> showing the translated phrase and language label)
3. Ensure every <text> element is readable, well-spaced inside the 640x400 canvas, and never overflows the card.`;

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: prompt,
      generation_config: { thinking_level: "low" },
      store: false,
    });

    let svg = (interaction.output_text ?? "").trim();
    // Strip accidental markdown fences if present
    svg = svg.replace(/^```(?:svg|xml)?\s*/i, "").replace(/```$/i, "").trim();

    if (!svg.includes("<svg")) {
      res.status(502).json({ error: "Model did not return a valid SVG graphic." });
      return;
    }

    res.json({ svg });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate SVG phrase card";
    console.error("/api/phrase-card error:", err);
    res.status(500).json({ error: message });
  }
});

const httpServer = http.createServer(app);

// WebSocket server for Gemini Live API (Speech-to-Speech Translation & Live Transcription)
const wss = new WebSocketServer({ noServer: true });

httpServer.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (url.pathname === "/ws/live") {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  }
});

interface LiveSessionHandle {
  sendRealtimeInput: (input: Record<string, unknown>) => void;
  close: () => void;
}

wss.on("connection", async (clientWs: WebSocket, req) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const mode = url.searchParams.get("mode") || "translate"; // "translate" | "transcribe"
  const targetLang = url.searchParams.get("targetLang") || "en";
  const voiceName = url.searchParams.get("voice") || "";

  let session: LiveSessionHandle | null = null;
  let closed = false;

  const safeSend = (payload: Record<string, unknown>) => {
    if (!closed && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  try {
    if (mode === "transcribe") {
      session = (await liveAi.live.connect({
        model: "gemini-3.5-transcribe-live",
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            languageCodes: [],
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              safeSend({
                type: "interimInputTranscript",
                text: content.interimInputTranscription.text,
              });
            }
            if (content?.inputTranscription?.text) {
              safeSend({
                type: "inputTranscript",
                text: content.inputTranscription.text,
              });
            }
            if (content?.turnComplete) {
              safeSend({ type: "turnComplete" });
            }
          },
          onerror: (err: unknown) => {
            console.error("Live transcribe error:", err);
            safeSend({
              type: "error",
              message: err instanceof Error ? err.message : "Live transcription error",
            });
          },
          onclose: () => {
            safeSend({ type: "sessionClosed" });
          },
        },
      })) as unknown as LiveSessionHandle;
    } else {
      const config: Record<string, unknown> = {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        translationConfig: {
          targetLanguageCode: targetLang,
          echoTargetLanguage: false,
        },
      };

      if (voiceName) {
        config.speechConfig = {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        };
      }

      session = (await liveAi.live.connect({
        model: "gemini-4-live-translate",
        config,
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              safeSend({
                type: "interimInputTranscript",
                text: content.interimInputTranscription.text,
              });
            }
            if (content?.inputTranscription?.text) {
              safeSend({
                type: "inputTranscript",
                text: content.inputTranscription.text,
              });
            }
            if (content?.outputTranscription?.text) {
              safeSend({
                type: "outputTranscript",
                text: content.outputTranscription.text,
              });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeSend({
                  type: "audio",
                  data: part.inlineData.data,
                });
              }
            }
            if (content?.interrupted) {
              safeSend({ type: "interrupted" });
            }
            if (content?.turnComplete) {
              safeSend({ type: "turnComplete" });
            }
          },
          onerror: (err: unknown) => {
            console.error("Live translate error:", err);
            safeSend({
              type: "error",
              message: err instanceof Error ? err.message : "Live translation error",
            });
          },
          onclose: () => {
            safeSend({ type: "sessionClosed" });
          },
        },
      })) as unknown as LiveSessionHandle;
    }

    safeSend({ type: "ready" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to connect to Gemini Live";
    console.error("WebSocket live connect error:", err);
    safeSend({ type: "error", message });
    clientWs.close();
    return;
  }

  clientWs.on("message", (raw) => {
    if (!session || closed) return;
    try {
      const msg = JSON.parse(raw.toString()) as {
        type?: string;
        audio?: string;
      };
      if (msg.type === "audio" && msg.audio) {
        session.sendRealtimeInput({
          audio: {
            data: msg.audio,
            mimeType: "audio/pcm;rate=16000",
          },
        });
      } else if (msg.type === "audioStreamEnd") {
        session.sendRealtimeInput({ audioStreamEnd: true });
      }
    } catch (err) {
      console.error("Invalid WebSocket client message:", err);
    }
  });

  clientWs.on("close", () => {
    closed = true;
    try {
      session?.close();
    } catch {
      // ignore close errors
    }
    session = null;
  });
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`LiveBridge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
