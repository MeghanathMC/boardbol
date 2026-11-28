# BoardBol v1 — Technical Task Document

Nov 28, 2026 · @Meghanath

## Base principles

v1 ships five scenes, but it is built so the finale can add scenes, languages and AI providers by adding files, not rewriting core code. The PRD (BoardBol — Prototype PRD) defines what v1 does; this document defines how to build it, task by task.

Six rules hold the base together:

1. **One pipeline for every input.** Live speech, demo mode and tests all enter the same function, `handleUtterance(alternatives)`. Demo mode is not a separate code path, so whatever the demo shows is what voice does.
2. **Pure core, thin UI.** Normalising, parsing, validating and building scene steps are pure TypeScript functions with no React and no browser APIs. They are unit-tested and can later move to a server unchanged.
3. **Providers behind interfaces.** Speech-to-text, text-to-speech and the LLM fallback each sit behind an interface. v1 uses the browser's Web Speech API; the finale can swap in a cloud provider without touching the parser or scenes.
4. **Scenes are plugins.** Each scene is one folder exporting a `SceneDefinition`: params schema, validation, step builder, renderer, voice rules and examples. A registry lists them. Adding a scene never edits the player.
5. **Steps, not frames.** A scene produces an array of plain step objects; the player only moves an index through them and the renderer draws the current step. This makes play, pause, back, replay and undo free for every scene.
6. **Words in a catalogue.** Every caption and spoken reply comes from a message catalogue keyed by ID with English and Hinglish text. Adding Kannada or Tamil later is a new catalogue file.

## Tech stack decision

The stack uses Sarvam Saaras v4 for speech recognition, Claude for understanding commands, and a TypeScript React + Node app, with no database in v1. Every cloud model sits behind a provider interface with a free browser fallback, because the hackathon rule requires the app to start and work without keys.

**Decision summary**

| Layer | Primary (best quality, needs key) | Fallback (no key) | Why this pick |
| --- | --- | --- | --- |
| Speech-to-text | Sarvam `saaras:v4` over its realtime WebSocket, `mode="codemix"`, keyterms set to teaching words | Browser Web Speech API (`en-IN`) | Built for Indian languages and Hinglish; keyterm prompting fixes "binary", "node", "hypotenuse" at the source |
| Voice activity and noise | Silero VAD in the browser (`@ricky0123/vad-web`) + mic constraints `noiseSuppression`, `echoCancellation`, `autoGainControl` | Same | Only speech segments are sent, cutting cost and classroom noise |
| Command understanding | Rule parser first; Claude Haiku 5.5 (`claude-haiku-5-5`) with a tool schema for anything rules miss | Rule parser only | Rules are instant and free for known commands; the model handles free phrasing and returns validated JSON |
| AI-generated scenes (finale) | Claude Sonnet 5.5 (`claude-sonnet-5-5`) returning scene params or a node/edge diagram JSON, validated by Zod | Built-in scenes only | Strongest structured output for new topics; never rendered unless it passes the schema |
| Text-to-speech | Sarvam Bulbul (Indian voices, streaming) | Browser `speechSynthesis` | Natural Indian-accented voice for clarifying questions and narration |
| Front end | React 18 + TypeScript + Vite (SPA) | — | A canvas app with no SEO or SSR needs; Vite keeps builds fast |
| Server | Node 20 + Express + `ws` | — | Holds API keys, proxies the audio WebSocket to Sarvam, calls Claude; same language and types as the front end |
| Database | None in v1 (in-memory state) | — | Nothing needs saving yet; add one only with saving and sharing |

**Speech recognition: options compared**

| Option | Indian language coverage | Hinglish / code-mix | Domain words | Streaming | Verdict |
| --- | --- | --- | --- | --- | --- |
| [Sarvam Saaras v4](https://docs.sarvam.ai/api/getting-started/models/saaras.md) | 22 Indian languages + English, auto-detect | Native `codemix` mode | Keyterms, up to 50 | Realtime WebSocket | **Primary.** Best fit for classroom Hinglish, Kannada and Tamil |
| [Deepgram Nova-3 multilingual](https://developers.deepgram.com/docs/nova-3-language-prompting.md) | Hindi among its multilingual set; Kannada and Tamil not in the original ten | Mid-sentence switching | Keyterms | Yes | Strong backup for English and Hindi only |
| [Wispr Flow API](https://api-docs.wisprflow.ai/) | 100+ languages | Yes | Learns names and terms | WebSocket | Worth testing: sponsor's own API. Risk: it auto-edits text ("actually 7" becomes 7), which may rewrite commands |
| Browser Web Speech | Depends on Chrome's engine | Weak | None | Yes | Fallback only, so the app works without keys |

Sarvam reports that [Saaras V3 beat GPT-4o Transcribe, Gemini 3 Pro and Deepgram Nova-3](https://business-standard.com/technology/tech-news/saaras-v3-beats-gemini-gpt-4o-on-indian-speech-benchmarks-says-sarvam-ai-126021200384_1.html) on Indian speech benchmarks. These are the vendor's own numbers, so record 20 real classroom commands on Saturday and compare Sarvam, Deepgram and Web Speech on them before locking in.

**React vs Next.js vs Python**

| Option | Fits BoardBol? | Reason |
| --- | --- | --- |
| React + Vite + Node server | **Chosen** | The canvas is fully client-side; one language end to end; shared types between parser, server and UI; a plain `ws` proxy for streaming audio is simple |
| Next.js | Possible, not needed | Its strengths (server rendering, SEO, routing) don't help a single-screen canvas; long-lived audio WebSockets are awkward in its route handlers |
| Python (FastAPI) | Later, if needed | Only worth it to self-host open Indic speech models on a GPU. Judges' machines won't have one, so it can't be the v1 base |

**Database**

v1 needs none. For the finale's saving, sharing and class sessions, use PostgreSQL with the Drizzle ORM, added as a `db` service in `docker-compose.yml` so it still starts without any keys. Hosted Postgres (Supabase or Neon) can replace that container for the live link. Define a `BoardRepository` interface now so the switch touches one file.

**Tasks this adds to the breakdown**

| ID | Task | Est. |
| --- | --- | --- |
| T12a | Server WebSocket proxy to Sarvam realtime (`/ws/stt`), keyterms list, key read from env, "key not set" status when missing | 1.5 |
| T12b | Sarvam speech provider in the browser: capture 16 kHz PCM, stream through the proxy, map results to `SpeechResult` | 1.25 |
| T12c | VAD + mic constraints; provider picker (Sarvam if key, else Web Speech) | 0.75 |
| T29a | Bulbul TTS provider with browser fallback | 0.5 |
| T32 | Change to Claude Haiku 5.5 with a tool schema matching `Intent` | (same) |

These add about 4 hours. If time is short, ship Web Speech first (T12) and add Sarvam (T12a–c) next, since the provider interface means nothing else changes.

`.env.example` gains `SARVAM_API_KEY=` and `ANTHROPIC_API_KEY=`; both are optional. Free tiers exist for Sarvam, so the demo video can show the primary stack while judges can still run the fallback.

## Module contracts

Write these types first, in `web/src/core/types.ts` and the provider folders. Every task in the breakdown codes against them, so changing one later is a deliberate decision, not drift.

**Speech in**

```ts
export interface Alternative { transcript: string; confidence: number }
export interface SpeechResult { alternatives: Alternative[]; isFinal: boolean; lang: LangCode }
export type LangCode = 'en-IN' | 'hi-IN' | 'kn-IN' | 'ta-IN';
export type SpeechError = 'not-allowed' | 'unsupported' | 'network' | 'no-speech' | 'unknown';

export interface SpeechProvider {
  readonly id: string;                 // 'webspeech'
  isSupported(): boolean;
  start(lang: LangCode): void;
  stop(): void;
  onResult(cb: (r: SpeechResult) => void): () => void;   // returns unsubscribe
  onError(cb: (e: SpeechError) => void): () => void;
}
```

**Intent**

```ts
export type Action = 'create' | 'run' | 'control' | 'edit' | 'undo' | 'redo' | 'clear' | 'explain' | 'sort' | 'answer';
export type ControlKind = 'play' | 'pause' | 'next' | 'back' | 'replay' | 'slower' | 'faster';

export interface Intent {
  action: Action;
  scene: SceneId | null;
  params: Record<string, unknown>;     // validated by the scene's schema
  control?: ControlKind;
  language: 'en' | 'hi' | 'mixed';
  confidence: number;                  // 0..1
  source: 'rules' | 'llm' | 'demo';
  corrected: string[];                 // words changed by vocab fix
  raw: string;
}

export type ParseResult =
  | { kind: 'intent'; intent: Intent }
  | { kind: 'ignored' }                // no wake word
  | { kind: 'lowConfidence'; raw: string }
  | { kind: 'unknown'; raw: string };
```

**Command rules**

```ts
export interface CommandRule {
  id: string;                          // 'binary_search.run'
  patterns: RegExp[];                  // run on normalised text
  toIntent(m: RegExpMatchArray, text: string): Omit<Intent, 'language' | 'confidence' | 'source' | 'corrected' | 'raw'>;
}
```

**Scenes**

```ts
export type SceneId = 'array' | 'linear_search' | 'binary_search' | 'linked_list' | 'right_triangle';

export interface Step<D = unknown> { id: string; data: D; captionKey?: MessageKey; captionVars?: Record<string, string | number> }

export type Validation = { ok: true } | { ok: false; missing?: string[]; errorKey: MessageKey; vars?: Record<string, string | number> };

export interface SceneDefinition<P = any, D = any> {
  id: SceneId;
  label: string;
  schema: ZodType<P>;                  // params shape
  requires?: SceneId[];                // e.g. binary_search requires array on canvas
  validate(params: P, board: BoardState): Validation;
  buildSteps(params: P, board: BoardState): Step<D>[];
  Renderer: React.FC<{ step: Step<D>; theme: ThemeTokens }>;
  rules: CommandRule[];
  examples: string[];                  // shown in the cheat sheet
}
```

**Board state (Zustand store)**

```ts
export interface BoardState {
  scene: SceneId | null;
  params: Record<string, unknown>;
  steps: Step[];
  stepIndex: number;
  playing: boolean;
  speed: 0.5 | 1 | 2;
  narrate: boolean;                    // 'explain while you run'
  pending: { intent: Intent; missing: string[] } | null;   // awaiting a clarifying answer
  history: Snapshot[];                 // max 20
  future: Snapshot[];
  mic: 'off' | 'listening' | 'heard' | 'error';
  lang: LangCode;
  theme: 'light' | 'dark' | 'system';
}
```

**Replies out**

```ts
export type MessageKey = string;       // 'found', 'notSorted', 'didntCatch', ...
export interface Reply { key: MessageKey; vars?: Record<string, string | number>; speak?: boolean; tone?: 'info' | 'success' | 'warn' }
export interface TTSProvider { speak(text: string, lang: LangCode): void; cancel(): void }
export interface IntentLLM { parse(raw: string): Promise<Intent | null> }   // v1: calls /api/parse
```

## Repo setup and conventions

One repo, two packages (`web` and `server`), npm workspaces, and a folder layout that separates the pure core from React and from browser providers.

| Area | Choice | Why |
| --- | --- | --- |
| Front end | React 18, TypeScript (strict), Vite 5 | Fast builds, typed contracts |
| State | Zustand | Small, no boilerplate, works outside React (pipeline can call it) |
| Validation | Zod | Scene param schemas double as LLM output validation later |
| Animation | Framer Motion on SVG elements | Declarative transitions keyed by step |
| Server | Node 20, Express | Serves the build and `/api/parse`; room for finale APIs |
| Tests | Vitest | Same config as Vite; fast table tests for the parser |
| Lint/format | ESLint + Prettier | Consistent code for finale teammates |
| Container | Multi-stage Dockerfile, `docker-compose.yml` on port 3000 | Hackathon requirement |

**Folder layout**

```
boardbol/
  package.json                 # workspaces: web, server
  docker-compose.yml  Dockerfile  .env.example  README.md
  server/
    src/index.ts               # express, static, /api/health, /api/parse
  web/src/
    core/                      # PURE: no React, no window
      types.ts
      pipeline.ts              # handleUtterance()
      wake.ts  normalize.ts  numbers.ts  vocab.ts
      parser.ts                # runs registry rules
      validate.ts
      messages/en.ts  messages/hi.ts  messages/index.ts
      __tests__/
    scenes/
      registry.ts
      array/        { index.ts, steps.ts, rules.ts, Renderer.tsx, steps.test.ts }
      binarySearch/ ...
      linearSearch/ ...
      linkedList/   ...
      rightTriangle/...
    providers/
      speech/webspeech.ts      # implements SpeechProvider
      tts/webtts.ts            # implements TTSProvider
      llm/apiParse.ts          # implements IntentLLM
    store/board.ts             # zustand store + actions
    player/usePlayer.ts        # step timer
    ui/
      Canvas.tsx  Dock.tsx  TitlePill.tsx  StatusCluster.tsx
      Captions.tsx  StepPanel.tsx  ZoomPanel.tsx  Banner.tsx  CheatSheet.tsx
    theme/tokens.css  theme/useTheme.ts
    demo/script.ts  demo/runDemo.ts
    App.tsx  main.tsx
```

**Rules for the code**

- Nothing in `core/` imports from `react`, `ui/` or `providers/`. Add an ESLint `no-restricted-imports` rule for this.
- UI components read from the store and call store actions; they never call the parser directly.
- All text the user sees comes from `messages/`, never a string literal in a component.
- Colours only via CSS variables from `tokens.css`; no hex values in components.
- Scripts: `npm run dev`, `npm run build`, `npm test`, `npm run lint`, `npm start` (server).
- Commits: one task ID per commit, e.g. `T15: rule parser for array and search`. This leaves a clean history to show at the finale.

## Task breakdown

36 tasks in six milestones, about 30 hours of work. Build in milestone order: M0 to M3 give a working voice-to-binary-search demo by Saturday night, and everything after makes it robust and shippable. Estimates are in hours, for one person.

### M0 · Foundation (Sat, \~3h)

| ID | Task | Files | Done when | Est. |
| --- | --- | --- | --- | --- |
| T01 | Init repo with npm workspaces; Vite React TS app in `web`, strict TS, ESLint, Prettier, Vitest | `package.json`, `web/*` | `npm run dev` shows a blank page; `npm test` runs | 0.75 |
| T02 | Express server: serve `web/dist`, `GET /api/health`, `POST /api/parse` returning `{error:'key not set'}` when no key | `server/src/index.ts` | `curl /api/health` returns ok | 0.5 |
| T03 | Multi-stage Dockerfile, `docker-compose.yml` on 3000, `.env.example` | root | `docker compose up` shows the app at localhost:3000 with no `.env` | 1 |
| T04 | Write `core/types.ts` with every contract from this doc | `core/types.ts` | Compiles; nothing imports React | 0.5 |
| T05 | README skeleton: run steps, commands list, demo mode | `README.md` | A friend can follow it | 0.25 |

### M1 · Canvas shell (Sat, \~5h)

| ID | Task | Files | Done when | Est. |
| --- | --- | --- | --- | --- |
| T06 | Theme tokens (light/dark), `useTheme` with system, light, dark and `localStorage` | `theme/*` | Toggle switches every colour; reload keeps choice | 0.75 |
| T07 | Canvas: full viewport, dot grid via CSS radial-gradient, SVG stage centred and scaled to fit, zoom 50–200% | `ui/Canvas.tsx` | Resizing keeps the stage centred | 1 |
| T08 | Floating panels: TitlePill, StatusCluster, ZoomPanel, StepPanel | `ui/*.tsx` | Positions match the PRD; both themes look finished | 1 |
| T09 | Dock: step back/play/next, mic (48px, pulse), undo/redo/clear, demo, cheat sheet; tooltips with voice phrases; spacebar toggles mic | `ui/Dock.tsx` | Centred at bottom from 1024px up | 1.25 |
| T10 | Captions bar: interim text grey, final command bold, auto-fade 4s, tone colours | `ui/Captions.tsx` | Driven by a store field | 0.5 |
| T11 | Zustand store with BoardState and actions (setScene, setStep, play, pause, setSpeed, pushHistory, undo, redo, clear, setMic, showReply) | `store/board.ts` | Actions unit-tested | 0.75 |

### M2 · Voice core (Sat–Sun, \~7h)

| ID | Task | Files | Done when | Est. |
| --- | --- | --- | --- | --- |
| T12 | WebSpeech provider: continuous, interim, 3 alternatives, auto-restart on `onend`, error mapping | `providers/speech/webspeech.ts` | Speaking shows interim captions; errors reach the store | 1.25 |
| T13 | Wake word: accept board/bord/boad/bored/bod as first word; strip it | `core/wake.ts` + test | 10 test cases pass | 0.5 |
| T14 | Normaliser: lowercase, fillers, punctuation, Hinglish verbs to English | `core/normalize.ts` + test | 15 test cases pass | 0.75 |
| T15 | Number words to digits, English 0–100 and Hindi 0–20, plus ranges ("5 to 14", "1 se 10") | `core/numbers.ts` + test | "das" → 10, "fourteen" → 14, "5 to 14" → \[5..14\] | 1 |
| T16 | Vocabulary fix with Levenshtein ≤ 2 across 3 alternatives; record corrected words | `core/vocab.ts` + test | "minary" → binary, "note" → node | 0.75 |
| T17 | Parser: run all registry rules in order on normalised text; compute confidence | `core/parser.ts` | Returns ParseResult for every branch | 0.75 |
| T18 | Pipeline: `handleUtterance(alternatives)` → wake → normalise → parse → validate → dispatch to store; handles pending clarification answers | `core/pipeline.ts` | One entry point used by voice, demo and tests | 1.25 |
| T19 | Parser test table: 40+ utterances (English, Hinglish, misheard) with expected intents | `core/__tests__/parser.test.ts` | All pass; this file is the regression net | 0.75 |

### M3 · Scene engine (Sun, \~8h)

| ID | Task | Files | Done when | Est. |
| --- | --- | --- | --- | --- |
| T20 | Scene registry; `getScene(id)`, `allRules()` | `scenes/registry.ts` | Adding a scene = one import line | 0.5 |
| T21 | Player hook: interval by speed (3s/1.5s/0.75s), play, pause, next, back, replay; narration hook per step | `player/usePlayer.ts` | Works with any steps array | 1 |
| T22 | History: snapshot before every create/edit; undo/redo, max 20 | `store/board.ts` | Undo after edit restores values | 0.5 |
| T23 | Array scene: create, change value, add at end, colour box, sort | `scenes/array/*` | Renders 1–16 boxes with indexes | 1.25 |
| T24 | Binary search scene: steps with low/mid/high, discarded range, comparison text, found/not found; requires sorted array | `scenes/binarySearch/*` | Step tests for found, not found, edges | 1.5 |
| T25 | Linear search scene | `scenes/linearSearch/*` | Step tests pass | 0.75 |
| T26 | Linked list scene: draw, insert after value (3 steps) | `scenes/linkedList/*` | Arrow re-points visibly | 1.25 |
| T27 | Right triangle scene: triangle, two leg squares, slide into hypotenuse square, equation | `scenes/rightTriangle/*` | 3,4 → 25 = 5² | 1.25 |

### M4 · Replies and errors (Sun, \~4h)

| ID | Task | Files | Done when | Est. |
| --- | --- | --- | --- | --- |
| T28 | Message catalogue en + hi with `t(key, vars, lang)` | `core/messages/*` | No user-facing literals in components | 0.75 |
| T29 | Reply service: caption + optional TTS + chime; narrate mode speaks each step | `providers/tts/webtts.ts`, store | "Explain while you run" speaks steps | 0.75 |
| T30 | Clarifying questions: missing params set `pending`; next utterance fills them | `core/pipeline.ts` | "Board, make an array" → question → answer works | 0.75 |
| T31 | Error states: low confidence, no scene, not sorted, unsupported, and banners for mic blocked, unsupported browser, network | `ui/Banner.tsx`, pipeline | Each case from the PRD table reproducible | 1 |
| T32 | LLM fallback client: call `/api/parse` only when rules fail; show "key not set" badge | `providers/llm/apiParse.ts`, server | App unaffected without key | 0.75 |

### M5 · Demo and ship (Sun–Mon, \~3h + video and deck)

| ID | Task | Files | Done when | Est. |
| --- | --- | --- | --- | --- |
| T33 | Demo mode: scripted transcripts fed through `handleUtterance` with timed gaps; captions show "Demo" | `demo/*` | Full flow plays with mic off | 0.75 |
| T34 | Cheat sheet popover built from each scene's `examples` | `ui/CheatSheet.tsx` | Lists all commands automatically | 0.5 |
| T35 | Clean-machine test: a friend clones, runs `docker compose up`, tries voice in Chrome | — | Works without help | 0.75 |
| T36 | Record demo video (≤ 3 min, unlisted), export deck PDF, submit | — | Submission verified before 6 pm, 30 Nov | 1+ |

**If time runs short,** cut in this order: T32 (LLM fallback), T26 and T27 (keep three scenes), T29 narration. Never cut T03, T18, T19, T24, T31 or T33.

## Extension guide

Each finale upgrade below touches only the files listed, which is the test that the v1 base was built right.

| To add | Steps | Files touched | Core changes |
| --- | --- | --- | --- |
| A new scene (bubble sort, stack, BFS on a graph) | Create folder with schema, `buildSteps`, `Renderer`, rules, examples, tests; add one line to the registry | `scenes/<new>/*`, `scenes/registry.ts` | None |
| A new voice command for an existing scene | Add a `CommandRule` and a test row | `scenes/<scene>/rules.ts`, parser test | None |
| A language (Kannada, Tamil) | Add a message file, number words, verb map; add to language picker | `core/messages/kn.ts`, `core/numbers.ts`, `core/normalize.ts` | None |
| A cloud speech provider (better Indian accents, offline-friendly) | Implement `SpeechProvider`; pick it by env flag | `providers/speech/<name>.ts`, server route if it needs a key | None |
| AI-generated scenes for any topic | Server route asks the LLM for a scene ID + params (validated by the scene's Zod schema) or for a generic "diagram" scene's node/edge JSON | `server/src/*`, `providers/llm/*`, `scenes/diagram/*` | None |
| Saving and sharing boards | Store snapshots server-side; add a share link | `server/src/*`, `store/board.ts` | Store gains `boardId` |
| Teacher accounts and class sessions | Auth on the server; students join by code to view the same board | `server/*`, new `ui/` panels | Store syncs over WebSocket |

The ordering at the finale should follow the pitch: first breadth of subjects (more scenes and the AI diagram scene), then languages, then classroom features like saving and sharing.

## Testing and release

Automated tests guard the pure core; a short manual script guards voice and visuals, since the browser speech engine can't be unit-tested.

**Automated (Vitest, run on every commit)**

- Wake word, normaliser, numbers and vocab: table-driven tests, at least 50 cases in total.
- Parser: the 40+ utterance table from T19, covering English, Hinglish and misheard words.
- Scenes: `buildSteps` tests for each scene, including edge cases (1 element, target at first and last index, target absent, unsorted input).
- Pipeline: feed alternatives into `handleUtterance` and assert the resulting store state, including the clarifying-question round trip.

**Manual voice script (Chrome, 10 minutes)**

- [ ] Mic on; normal talk without "Board" changes nothing.
- [ ] Core flow: array 5 to 14, binary search 12, search 3.
- [ ] Controls: slower, pause, next step, go back, replay.
- [ ] Edits: change 14 to 40, add 20 at the end, undo, redo.
- [ ] Linear search, linked list insert, right triangle.
- [ ] Hinglish: "Board, das elements ka array banao, 1 se 10", "Board, 7 ko search karo".
- [ ] Mumbled command shows "Didn't catch that".
- [ ] Binary search on an unsorted array shows the warning.
- [ ] Block the mic in Chrome settings: banner appears, demo still works.
- [ ] Repeat the core flow in dark mode at 1366×768 and 1920×1080.

**Release checklist (30 Nov)**

- [ ] `npm test` and `npm run lint` pass.
- [ ] `docker compose down && docker compose build --no-cache && docker compose up` works on a clean clone.
- [ ] No real keys committed; `.env.example` present; app starts without `.env`.
- [ ] Repo public; README has run steps, commands and demo mode.
- [ ] YouTube demo unlisted, under 3 minutes.
- [ ] Deck PDF covers problem, users, dependencies and their risks, and launch plan, as text.
- [ ] Submitted and verified before 6 pm, leaving time to fix and resubmit.
