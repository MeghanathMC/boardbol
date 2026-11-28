# BoardBol

Say a concept out loud and watch it animate on a whiteboard-style canvas, in computer science, maths, physics or chemistry. No typing, and no API keys needed.

> "Shortest path from A to F"
> "Throw a ball at 45 degrees at 20 metres per second"
> "Show the structure of sodium"

BoardBol draws the way a teacher draws on a board, step by step, with a caption for every move: boxes filled one number at a time, comparisons and swaps in a sort, distances updating across a graph, a ball tracing its parabola, electrons filling their shells.

## Run it

You need Docker with Compose v2.24 or later.

```bash
git clone https://github.com/MeghanathMC/boardbol.git
cd boardbol
docker compose up --build
```

Open **http://localhost:3000** in **Chrome or Edge**, allow the microphone, then press the mic button (or the spacebar) and say a command.

No `.env` file and no keys are needed. For natural speech, copy `.env.example` to `.env` and add a key:

| Variable | What it turns on | Without it |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | **Natural speech.** Claude Haiku 5.5 reads each sentence with what's on the board and the last few turns, so teachers can talk freely: "only make an array of 10 elements", then "add some numbers", then "find the biggest one". It also tells teaching talk apart from requests | Built-in rule parser: the phrasings in the cheat sheet, with partial requests and "add some numbers" still working |
| `SARVAM_API_KEY` | Reserved for Sarvam Saaras v4 speech recognition (planned, not used yet) | Chrome's built-in speech recognition, which is what BoardBol uses today |

### Without a microphone

Press **Demo** (the ▶ circle in the bottom toolbar). It plays one stop per domain with the mic off: an array and binary search, bubble sort and merge sort, a linked-list insert, Dijkstra's shortest path, Pythagoras, projectile motion, and sodium and chlorine atoms (the last in Hinglish). Every line goes through the same pipeline that live voice uses. Press Demo again, or the mic, to stop.

### If voice doesn't work

| You see | Do this |
| --- | --- |
| "Allow microphone access in Chrome…" | Click the lock icon in the address bar, allow the microphone, reload. Or press "Watch the demo" |
| "Voice needs Chrome or Edge…" | Open http://localhost:3000 in Chrome or Edge |
| "Voice needs internet…" | Chrome's speech recognition runs online; reconnect |
| "Didn't catch that" | Say it again a little closer to the laptop |

## Voice commands

With a key, just talk: BoardBol works out what you want from the sentence, the board and what you said before, and runs several steps if one sentence asks for them ("make an array 1 to 10 and search for 7"). Short playback words (pause, slower, next, undo) are handled instantly on the laptop. Normal teaching talk is ignored silently. Without a key, the phrasings below work. Starting with **"Board, …"** works in both. The list is in the app: press the speech-bubble button or "?".

Partial requests work: "only make an array of 10 elements" draws 10 empty boxes, and "add some numbers" fills them.

To require the wake word again (the PRD's original design), set `WAKE_WORD_REQUIRED = true` in `web/src/core/config.ts`.

### Computer science

| Say | What happens |
| --- | --- |
| make an array of 10 elements, 5 to 14 | Draws 10 boxes with indexes |
| binary search for 12 · linear search for 8 | Animates the search step by step (low, mid, high; or a pointer box by box) |
| bubble sort it · sort using merge sort · merge sort 8 3 5 1 9 2 | Animated sorts: compares, swaps or merges through a temp row, with counters and the complexity |
| change 14 to 40 / add 20 at the end / remove 7 / make the middle box red / sort it | Edits the array |
| linked list 3, 7, 9 · insert 5 after 3 | Draws a list, then the insert in the algorithm's order |
| show a graph · BFS from A · shortest path from A to F | A weighted graph; BFS with its queue; Dijkstra with a distance table and the shortest path lit up |

### Maths

| Say | What happens |
| --- | --- |
| right triangle with sides 3 and 4, show squares | Pythagoras with countable area squares |

### Physics

| Say | What happens |
| --- | --- |
| throw a ball at 45 degrees at 20 metres per second | Projectile motion to scale: velocity split, the flight, max height, range and time of flight with formulas |

### Chemistry

| Say | What happens |
| --- | --- |
| show the structure of sodium · Bohr model of carbon · atomic number 17 | Bohr model (elements 1–20): nucleus, shells filling 2, 8, 8, 2, valence electrons and valency |

### Playback

| Say | What happens |
| --- | --- |
| slower / faster / pause / play / next step / go back / replay | Playback (0.5x, 1x, 2x) |
| skip to the end · show only passes · step by step | For long algorithms |
| explain while you run | Speaks each step aloud |
| undo / redo / clear | History |

Hinglish works too, with Hinglish captions: "das elements ka array banao, 1 se 10", "12 ko search karo", "a se f tak shortest path", "60 degree par ball phenko", "chlorine ka atomic structure".

If you start with "Board" but say only part of a command ("Board, make an array"), BoardBol asks the missing question aloud and your next sentence answers it.

## Develop

```bash
npm install
npm run dev:server   # Express on :3000
npm run dev          # Vite on :5173 (proxies /api to :3000)
```

| Script | Does |
| --- | --- |
| `npm run dev` | Vite dev server for the web app |
| `npm run build` | Builds the web app and the server |
| `npm test` | Vitest: parser table, scenes, pipeline, demo script |
| `npm run lint` | ESLint |
| `npm start` | Runs the built server on :3000 |

## How it's built

React 18, TypeScript and Vite in `web/`; Node 20 and Express in `server/`; no database.

```
mic → speech recognition (browser)
    → playback words (pause, undo…): instant, local
    → Claude: sentence + board state + recent turns → 0–4 actions   (with a key)
    → otherwise: normalise (Hinglish, number words) → vocabulary fix → rule parser
    → scene check → scene steps → player → SVG canvas, captions and speech
```

- **One pipeline.** Live voice, demo mode and tests all call `handleUtterance()` in `web/src/core/pipeline.ts`.
- **Pure core.** `web/src/core/` has no React and no browser APIs, and is unit-tested.
- **Scenes are plugins.** Each folder in `web/src/scenes/` exports its domain, rules, checks, steps, renderer and cheat-sheet examples. Adding a scene is one folder plus one line in `scenes/registry.ts`.
- **Algorithms as traces.** Array algorithms drive a recorder (`web/src/core/trace/array.ts`: compare, swap, write, marks, pointers) that turns each moment into a frame; one renderer animates any trace.
- **Steps, not frames.** A scene returns a list of steps; the player only moves through them, so play, pause, back, replay and undo work for every scene.
- **Words in a catalogue.** Captions and spoken replies live in `web/src/core/messages/` (English and Hinglish).

`docs/scene-choreography.md` describes exactly how each scene is drawn. `BoardBol v1 — Technical Task Document.md` has the full design and task list, and `BoardBol — Prototype PRD.md` the product spec.
