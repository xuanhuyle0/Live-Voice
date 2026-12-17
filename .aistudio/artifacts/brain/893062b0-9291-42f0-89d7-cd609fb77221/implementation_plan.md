# LiveBridge — Real-Time Multilingual Voice Translator

A minimalist, high-contrast real-time speech-to-speech interpreter supporting over 70 languages with primary focus on **Vietnamese, English, and Korean**. Designed for effortless face-to-face dialogue across all ages, featuring a flip-screen conversation mode, live streaming translation that commits only when you tap **Finish Speaking**, smart voice-activity optimization, speaker or text-only modes, anonymous privacy control, dark mode, and full-Unicode PDF export.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Below are the product decisions confirmed during clarification along with one platform setup note before implementation begins.

- **Confirmed — Interface Language**: Full multilingual UI switcher supporting **Vietnamese, English, and Korean** (`VI` / `EN` / `KO`), updating all labels, buttons, empty states, and accessibility hints instantly.
- **Confirmed — Storage & Privacy**: Conversations are saved locally in the **browser (`localStorage`)** with zero login friction, paired with a prominent **Anonymous Mode** toggle that suspends all local persistence during private conversations.
- **Confirmed — Two-Way Layout**: **Face-to-Face Flip Screen Mode** as the primary dialogue layout (top panel rotated `180°` for the listener across the table, bottom panel upright for the speaker), with a quick toggle to switch to a standard upright side-by-side layout when sitting side by side.
- **Confirmed — Visual Aesthetic**: **Minimalist, large typography, high contrast** optimized for effortless reading and tapping by both seniors and younger users.
- **Platform Note — Optional Editable SVG Phrase Cards**: To support the requested **Editable Layered Graphic** capability (`gemini-nano-banana-3`), we will include a separate, clutter-free **Visual Phrase Card Studio** tab where users can generate and customize layered SVG communication cards (e.g., travel, dining, medical) without crowding the main translator screen. Using `gemini-nano-banana-3` requires upgrading the Gemini SDK (`>= 3.8.0`) and selecting a paid API key via the AI Studio prompt when execution starts.

---

## 1. Overview & Core Concept

- **What It Does**: Captures live speech from either participant, streams audio in real time to translate across 70+ languages (with Vietnamese, English, and Korean pinned upfront), displays live partial transcripts and translations as the speaker talks, and finalizes the turn with an animated checkmark only when the speaker taps **Finish Speaking**. Users can toggle between **Dialogue Speaker Mode** (plays translated speech aloud) and **Text-Only Mode** (silent high-contrast captions), save or export full transcripts as PDFs, and optionally create editable visual phrase cards.
- **Target Audience / Persona**: Multi-generational families, travelers, healthcare/service staff, and international teams communicating across Vietnamese, English, Korean, and 70+ global languages—especially older adults or non-technical users who need large text, unmistakable visual feedback, and zero setup.
- **Key Value**: Eliminates the awkward "wait until a sentence ends before anything happens" lag while preventing premature turn cutoffs—giving speakers complete control over when they finish speaking while maintaining natural conversational speed.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Zero-State & Setup**:
   - Opens directly into the clean **Face-to-Face Interpreter** canvas—no splash modals or sign-in walls.
   - Top minimal utility strip houses the app wordmark, interface language switcher (`VI / EN / KO`), **Anonymous Mode** toggle, **Dark/Light** theme switch, and navigation to **History** and **Phrase Cards**.
   - Both sides of the split canvas show large, unmistakable language selectors with **Tiếng Việt**, **English**, and **한국어** pinned first, followed by a searchable list of 70+ languages.
2. **Live Speaking & "Finish Speaking" Control**:
   - Tapping the oversized **Speak** button on either side begins streaming 16kHz PCM audio immediately and activates smart Voice Activity Detection (VAD) to trim dead silence and accelerate phrase processing.
   - **State 1 — Listening / Speaking**: Smooth concentric soundwave rings animate around the active speaker zone while live source transcription streams in real time.
   - **State 2 — Translating**: As speech segments flow, a crisp fluid shimmer/pulse indicator signals live translation in progress on the opposite listener panel (rotated `180°` in Face-to-Face mode).
   - **State 3 — Finish Speaking (`Hoàn thành nói`)**: The turn remains open—allowing the user to pause naturally to think—until they tap the prominent **Finish Speaking** button. Tapping it flushes the final audio buffer, completes the translation, plays the finalized spoken response (if Speaker Mode is active), and displays an animated **Completed Checkmark (`✓`)** before appending the turn to the conversation log.
3. **Speaker Mode vs. Text-Only Mode**:
   - One-tap toggle switches between **Speaker Dialogue** (streams natural translated audio and supports instant message replay) and **Text-Only** (mutes audio output and enlarges live captions for quiet environments like hospitals, libraries, or meetings).
4. **History, Anonymous Mode & PDF Export**:
   - When Anonymous Mode is off, completed turns auto-save into named sessions in browser storage. Users can revisit any past session, replay any turn aloud, filter by language, or click **Export PDF** to download a clean, paginated bilingual transcript.
   - Turning **Anonymous Mode** on immediately prevents new turns from being written to storage and displays a clear privacy indicator.
5. **Optional Visual Phrase Cards (Editable Layers)**:
   - Accessible from the secondary tab; users describe a situational card (e.g., allergy alert, hotel directions) to generate a layered SVG graphic, toggle individual `<g>` layers on/off, reorder layers, edit `<text>` labels inline in VI/EN/KO, recolor fills, and export `.svg`.

### Visual Identity & Theme

- **Aesthetic Direction**: High-contrast, distraction-free editorial utility—large legible typography, generous breathing room, and tactile touch zones tailored for all ages.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - *Light Mode*: Crisp alabaster canvas (`#F8FAFC`), pure white structural panels (`#FFFFFF`) with subtle `1px` borders (`#E2E8F0`), deep ink text (`#0F172A`), and focused Cobalt Blue (`#2563EB`) for primary speaker actions plus Emerald (`#059669`) strictly paired with checkmark icons for completed states.
  - *Dark Mode*: Deep obsidian slate canvas (`#090D16`), elevated charcoal surfaces (`#111827`) with subtle `1px` borders (`#1F2937`), high-contrast off-white text (`#F8FAFC`) with gentle letter-spacing compensation, and luminous Sky Blue (`#3B82F6`) accents.
  - Configured with Tailwind v4 `@custom-variant dark` so every surface, border, and text token pairs cleanly without contrast mismatches.
- **Typography & Hierarchy**:
  - *Display & Controls*: `Plus Jakarta Sans` (weights 600–700) for crisp legibility across Latin and Vietnamese diacritics, paired with native Hangul system fallback (`Apple SD Gothic Neo`, `Noto Sans KR`) for balanced Korean rendering.
  - *Transcript & Captions*: `DM Sans` at large accessible sizes (`20px–28px` live translation captions, `16px` body prose, `1.5–1.6` line height).
  - *Timestamps & Durations*: `JetBrains Mono` with `tabular-nums` so elapsed speaking timers never jitter.
- **Component Styling & Ergonomics**:
  - Minimum `48px × 48px` primary touch targets (`56px+` for Speak / Finish Speaking buttons).
  - Clean unboxed metadata using typographic dot separators (`·`)—no decorative pill clusters, no pulsing decorative status dots, no nested card-in-card clutter.
  - Subtle `150ms–200ms` compositor-only animations (`transform`, `opacity`) respecting `prefers-reduced-motion`.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Live Streaming + Explicit "Finish Speaking" Turn Gate**:
  - *Chosen Approach*: Stream 16kHz PCM continuously during speech for instant partial feedback, apply client-side RMS silence gating (smart VAD) to avoid wasting bandwidth on dead air, and hold the turn open until the user explicitly taps **Finish Speaking**.
  - *Why*: Automatic end-of-speech detectors frequently cut off elderly speakers or thoughtful pauses mid-sentence. Holding completion until an explicit button tap—while still translating continuously as they speak—delivers both speed and reliability.
  - *Alternatives Considered*: Pure auto-VAD turn submission (cuts off pauses) or record-then-translate (slow, no live feedback).
- **Decision 2 — Dual-Pipeline Audio + Text Intelligence**:
  - *Chosen Approach*: Use `gemini-4-live-translate` via a server-side WebSocket bridge for real-time speech-to-speech across 70+ languages; pair with `gemini-3.5-transcribe-live` / `gemini-3.5-flash-lite` for ultra-low-latency text-only captioning and smart phrase stabilization, `gemini-3.8-flash-lite-tts` for on-demand message replay, and `gemini-3.5-transcribe` for uploaded audio clips.
  - *Why*: Separates silent text-only speed from spoken dialogue playback and enables crisp replay of any historical message without re-opening a live session.
- **Decision 3 — Full-Unicode PDF Export (Vietnamese, Korean, 70+ Scripts)**:
  - *Chosen Approach*: Render an off-screen print-grade transcript sheet styled for clean pagination and convert/export to PDF via canvas-backed PDF generation (plus native print fallback), ensuring every Vietnamese tone mark, Korean Hangul syllable, and global script renders identically to screen without missing glyphs.
  - *Why*: Standard PDF core fonts strip or corrupt Vietnamese diacritics and CJK/Korean characters.
  - *Alternatives Considered*: Plain `jsPDF` built-in Helvetica text calls (breaks Vietnamese and Korean characters).
- **Decision 4 — Browser `localStorage` + Anonymous Mode**:
  - *Chosen Approach*: Store sessions, preferences (dark mode, UI language, default language pair, speaker/text mode), and saved SVG cards in `localStorage`, bypassed entirely whenever Anonymous Mode is active.
  - *Why*: Matches the confirmed zero-login preference, works instantly offline for reviewing past transcripts, and guarantees true local privacy in Anonymous Mode.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### System Architecture & Data Flow

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        Browser Client (React + Tailwind v4)                │
│                                                                            │
│  ┌──────────────────────┐   ┌────────────────────┐   ┌──────────────────┐  │
│  │ Face-to-Face View    │   │ History & PDF View │   │ Visual Card Tab  │  │
│  │ (180° Flip / Upright)│   │ (localStorage +    │   │ (SVG Layer/Text  │  │
│  │ Speak -> Finish Gate │   │  Unicode PDF Export│   │  Editor + Export)│  │
│  └──────────┬───────────┘   └─────────┬──────────┘   └────────┬─────────┘  │
│             │ 16kHz PCM + Smart VAD   │ REST (replay/clip)    │ REST       │
└─────────────┼─────────────────────────┼───────────────────────┼────────────┘
              │ WebSocket (/ws/live)    │ HTTPS (/api/*)        │ HTTPS
┌─────────────▼─────────────────────────▼───────────────────────▼────────────┐
│                    Express + WebSocket Server (server.ts)                  │
│                                                                            │
│  ┌───────────────────────────┐   ┌──────────────────────────────────────┐  │
│  │ Live Bridge Manager       │   │ REST Media & Fast Text Endpoints     │  │
│  │ • gemini-4-live-translate │   │ • /api/tts (gemini-3.8-flash-lite-tts│  │
│  │ • gemini-3.5-transcribe-  │   │ • /api/transcribe (gemini-3.5-trans.)│  │
│  │   live (text-only mode)   │   │ • /api/fast-translate (3.5-flash-lite│  │
│  │ • v1beta liveAi client    │   │ • /api/phrase-svg (nano-banana-3)    │  │
│  └───────────────────────────┘   └──────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **LanguageRegistry**: 75+ supported BCP-47 languages with native names, English/Vietnamese/Korean display names, and pinned quick-select order (`vi`, `en`, `ko` first).
- **DialogueSession**: `{ id, title, createdAt, updatedAt, langA, langB, turns: DialogueTurn[] }` persisted under `localStorage` only when `isAnonymous === false`.
- **DialogueTurn**: `{ id, speakerSide: 'A' | 'B', sourceLang, targetLang, sourceText, translatedText, timestamp, status: 'speaking' | 'translating' | 'completed', audioBase64?: string }`.
- **AppPreferences**: `{ uiLang: 'vi' | 'en' | 'ko', theme: 'light' | 'dark', outputMode: 'speaker' | 'text', layoutMode: 'flip' | 'standard', isAnonymous: boolean, langA: string, langB: string }`.
- **EditableCardState**: `{ title, rawSvg, sanitizedSvg, layers: Array<{ id, label, visible }>, selectedLayerId }`.

### Interactive Component & State Mapping

- **Speaker Control Bar (`A` & `B`)**:
  - *Click Speak*: Requests microphone (`16kHz` `AudioContext` + `AudioWorklet` / PCM capture), opens WebSocket session configured with `targetLanguageCode`, initializes `DialogueTurn` with `status: 'speaking'`, and starts VAD energy meter.
  - *Live Audio Stream*: Smart VAD filters silence frames while streaming speech frames; incoming `inputTranscript` and `outputTranscript` update the active turn live (`status` transitions smoothly to `'translating'` during active translation synthesis), while `24kHz` PCM audio queues gaplessly through a dedicated `24kHz` `AudioContext` when `outputMode === 'speaker'`.
  - *Click Finish Speaking*: Sends end-of-turn flush signal, stops mic capture cleanly, waits for final trailing output, flips `status` to `'completed'` (triggering the checkmark animation), and saves to `localStorage` unless `isAnonymous` is enabled.
- **Speaker / Text-Only Toggle**: Dynamically mutes/unmutes `24kHz` playback gain and routes silent sessions through the lowest-latency text pipeline (`gemini-3.5-transcribe-live` + `gemini-3.5-flash-lite`) when preferred.
- **History Drawer & PDF Exporter**: Lists saved sessions with search/delete controls, per-turn `gemini-3.8-flash-lite-tts` WAV replay button, pre-recorded audio upload via `gemini-3.5-transcribe`, and one-click Unicode PDF download.
- **Visual Phrase Card Studio**: Sends prompt to server `v1beta` `imageBetaAi` (`gemini-nano-banana-3` with `svg_layering`), sanitizes returned SVG with DOMPurify, and binds live layer visibility toggles, z-order controls, inline `<text>` editing, fill color pickers, and `.svg` file download.
