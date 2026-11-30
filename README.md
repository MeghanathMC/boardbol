# BoardBol

**India’s voice-first teaching board.** A teacher says a concept out loud, in English, Hindi or Hinglish, and the classroom board draws it live, step by step.

**Try it live: [boardbol.vercel.app](https://boardbol.vercel.app)** (use Chrome or Edge for voice, or press **Play the demo**).

> “Make an array 5, 8, 12, 20, 31” → “12 ko search karo”
> “Factorial of 4 using recursion”
> “Throw a ball at 45 degrees at 20 metres per second”
> “Sodium ka structure dikhao”

![A teacher says “12 ko search karo” and the projected BoardBol board runs a binary search while students watch](docs/art/boardbol-classroom.png)

## Why

Students memorise for the exam, write it down, and forget it a few weeks later. In class, a moving idea like binary search, recursion or a projectile is shown as one frozen chalk drawing or one PowerPoint slide. Recorded videos show a single fixed example and can’t take a student’s “what if?”. Animation tools need typing, and a teacher facing 30 to 60 students can’t stop to drive software.

BoardBol lets the teacher keep talking while the board animates what they say. A new doubt gets a new animation on the spot, with a caption on every step, so the class sees *why* and not just the answer.

## What it does

- **Four subjects:**
  - Computer science: arrays, searching, sorting, linked lists, graphs (BFS, Dijkstra) and code running in memory
  - Maths: Pythagoras
  - Physics: projectile motion
  - Chemistry: atomic structure
- **Code in memory.** Loops, functions and recursion in C, Java or Python run line by line on a real interpreter. You see variables on the stack, arrays on the heap and the call stack growing and unwinding. Teachers can also type or paste their own program.
- **Made for Indian classrooms:**
  - English, Hindi and Hinglish commands, including numbers said in Hindi (“baarah”)
  - Indian speech recognition and an Indian voice for replies, both from [Sarvam](https://www.sarvam.ai)
  - Captions on every step; projector-sized text in light and dark themes
- **Teaching-safe.** If BoardBol isn’t sure what was meant, it asks or changes nothing instead of guessing. Every answer from an AI model is checked before anything is drawn.
- **Controls:**
  - Playback: pause, step back, speed (0.25× to 2×) and undo
  - **Replays** of every animation in a board
  - A workspace of boards saved in the browser, with no sign-up

## Quick start

You need Docker with Compose v2.24 or later. **No keys and no `.env` file are needed.**

```bash
git clone https://github.com/MeghanathMC/boardbol.git
cd boardbol
docker compose up --build
```

1. Open **http://localhost:3000**. Without a Sarvam key, use Chrome or Edge for voice.
2. Press **Start teaching** to open the workspace.
3. Create a **New board**, or pick an example in any subject.
4. Allow the microphone, press the mic button (or the spacebar) and say a command.

**No microphone?** Press **Play the demo** (▶ in the bottom toolbar). It plays one stop per subject through the same pipeline as live voice:
- an array with binary search
- a linked-list insert
- Dijkstra’s shortest path
- Pythagoras
- sodium and chlorine atoms, the second in Hinglish
- projectile motion
- bubble sort and merge sort
- a for loop running in memory, then the same program in Python

## Optional keys

Copy `.env.example` to `.env` and add any of these. Each one is optional; without them, the built-in phrases and Chrome’s own speech recognition do the work.

| Variable | What it adds |
| --- | --- |
| `SARVAM_API_KEY` | **Indian speech recognition** (Sarvam `saaras:v4`) for Indian English, Hindi and Hinglish, in any modern browser, plus a **natural Indian voice** (Bulbul) for spoken replies. Audio goes through BoardBol’s server, so the key never reaches the browser. If Sarvam fails mid-class, BoardBol switches to the browser’s own recognition and voice by itself |
| `GEMINI_API_KEY`, `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` | **Free-form speech.** Teachers can talk naturally and give follow-ups: “only make an array of 10 elements”, “add some numbers”, “find the biggest one”. The model reads the sentence along with what’s on the board and the last few turns. It also ignores normal teaching talk |
| `OLLAMA_MODEL` | **Free-form speech with an open model on your own computer**: no key, and nothing sent to the cloud ([details below](#open-source-models-ollama)) |

Every model gets the same instructions and the same JSON schema. Every answer is checked again on the server and in the browser before anything is drawn. Switching models changes speed and cost, never what the board is allowed to do.

If several keys are set, `LLM_PROVIDER` picks one. Otherwise BoardBol uses the first that is set, in this order: Claude, OpenAI, Gemini, Ollama. Placeholder values copied from `.env.example` count as not set.

## Voice commands

With a model set up, just talk. Short playback words (pause, slower, undo) are handled instantly on the laptop, and normal teaching talk is ignored. Without a model, the phrasings below work. The full list is also in the app: press **?**.

### Computer science

| Say | What happens |
| --- | --- |
| make an array of 10 elements, 5 to 14 | Draws 10 boxes with indexes |
| binary search for 12 · linear search for 8 | Animates the search step by step (low, mid and high, or a pointer moving box by box) |
| bubble sort it · merge sort 8 3 5 1 9 2 | Animated sorts that compare, swap or merge, with counters and the complexity |
| change 14 to 40 · add 20 at the end · remove 7 | Edits the array |
| linked list 3, 7, 9 · insert 5 after 3 | Draws a list, then the insert in the order the code does it |
| show a graph · BFS from A · shortest path from A to F | A weighted graph; BFS with its queue; Dijkstra with a distance table, ending with the shortest path lit up |
| for loop from 1 to 5 · sum of 1 to 10 using a for loop · while loop countdown from 5 · multiplication table of 7 | **Code in memory.** The program runs line by line. Each variable is a box on the stack, and every loop check shows `i < 5 → 2 < 5 → true` |
| factorial of 4 using recursion · fibonacci of 5 · pass an array to a function | **The call stack.** Every call adds a frame; `return` sends the value back and removes the frame |
| show it in Python · convert to Java · python mein dikhao | The same program in another language, run by that language’s rules |

**Your own code.** The `</>` button opens an editor: paste a short C, Java or Python program and press Run (Ctrl + Enter). BoardBol runs it with its own interpreter, with no AI involved.
- **Supported:** whole numbers, booleans, int arrays, `if / else`, `for`, `while`, `break`, `continue`, printing, and functions including recursion.
- **Not supported:** anything else gets a plain message that points at the line.
- **Runtime errors** (an index out of bounds, division by zero, a loop that never ends) appear as a red step that explains the cause.

### Maths, physics, chemistry

| Say | What happens |
| --- | --- |
| right triangle with sides 3 and 4, show squares | Pythagoras with countable area squares |
| throw a ball at 45 degrees at 20 metres per second | Projectile motion to scale: the velocity split, max height, range and time of flight |
| show the structure of sodium · atomic number 17 | Bohr model (elements 1–20): shells filling up, valence electrons and valency |

### Playback

| Say | What happens |
| --- | --- |
| slower · faster · pause · play · next step · go back · replay | Playback control |
| skip to the end · show only passes | For long algorithms |
| explain while you run | Reads each step aloud |
| undo · redo · clear | History |

Hinglish works throughout, with Hinglish captions: “das elements ka array banao, 1 se 10”, “12 ko search karo”, “a se f tak shortest path”, “60 degree par ball phenko”.

## Open-source models (Ollama)

1. Download a model (about 4 GB):

   ```bash
   ollama pull qwen3.5:4b
   ```

2. Add `OLLAMA_MODEL=qwen3.5:4b` to `.env`.
3. Start BoardBol as usual.

A local model takes a few seconds per sentence, so the built-in phrases answer first, and only sentences they can’t place go to the model. Set `LLM_MODE=first` to send every sentence to the model.

We measured four models through BoardBol’s server on 9 test sentences, on an Apple M5 MacBook with 16 GB of memory:

| Model | Download | Correct | Typical answer |
| --- | --- | --- | --- |
| **`qwen3.5:4b`** (recommended) | 4.0 GB | 9 / 9 | ~3.5 s |
| `qwen2.5:7b` | 4.7 GB | 7 / 9 | ~5.5 s |
| `qwen3.5:9b` | 7.6 GB | 9 / 9 | ~12 s |
| `lfm2.5:8b` | 5.2 GB | 5 / 9 | ~4 s |

`.env.example` lists the other settings: `OLLAMA_URL`, `OLLAMA_TIMEOUT_MS`, `OLLAMA_KEEP_ALIVE` and `OLLAMA_THINK`.

On Linux, start Ollama with `OLLAMA_HOST=0.0.0.0 ollama serve` so that Docker can reach it.

`GET /api/health` shows which model and which speech service are in use.

## If voice doesn’t work

| You see | Do this |
| --- | --- |
| “Allow microphone access…” | Click the lock icon in the address bar, allow the microphone, then reload |
| “Voice needs Chrome or Edge…” | Use Chrome or Edge, or add a `SARVAM_API_KEY` to use any modern browser |
| “Voice needs internet…” | Speech recognition runs online; reconnect |
| “Didn’t catch that” | Say it again, a little closer to the laptop |

## Develop

```bash
npm install
npm run dev:server   # Express on :3000
npm run dev          # Vite on :5173, proxying /api to :3000
```

| Script | Does |
| --- | --- |
| `npm test` | Runs 629 Vitest tests: algorithms checked against reference answers, the code interpreter, parsers, scenes, the voice pipeline and the demo |
| `npm run lint` | ESLint |
| `npm run build` | Builds the web app and the server |
| `npm start` | Runs the built server on :3000 |

## How it’s built

The front end uses React 18, TypeScript and Vite (`web/`). The server uses Node 20 and Express (`server/`). There is no database: boards are saved in the browser.

```
mic → Sarvam speech recognition (or the browser's own)
    → playback words (pause, undo…): instant, on the laptop
    → AI model, if set: sentence + board state + recent turns → up to 4 checked actions
    → otherwise: Hinglish and number-word normalising → built-in phrases
    → scene check → steps → player → SVG board, captions and voice
```

- **One pipeline.** Live voice, the demo, the workspace and the tests all call `handleUtterance()` in `web/src/core/pipeline.ts`.
- **Pure, tested core.** `web/src/core/` uses no React and no browser APIs.
- **Scenes are plugins.** Each folder in `web/src/scenes/` holds its rules, checks, steps and renderer. Adding a subject means one folder plus one line in `scenes/registry.ts`.
- **A real interpreter.** `web/src/core/program/` parses C, Java and Python into one syntax tree, runs it and records every step. What the board shows is what the computer would actually do, never a model’s guess.
- **Steps, not video.** Every scene is a list of steps, so play, pause, back, speed, replay and undo work everywhere.

More detail:
- `docs/scene-choreography.md`: how each scene is drawn
- `BoardBol v1 — Technical Task Document.md`: the full design and task list
- `BoardBol — Prototype PRD.md`: the product specification

## Status

BoardBol is a prototype. What works today is listed above and covered by the tests.

**Next:**
- Tamil, Telugu, Kannada and more Indian languages
- Push-to-talk, to cut speech costs
- More topics in every subject
- Boards on every device and shareable replays (Pro)
