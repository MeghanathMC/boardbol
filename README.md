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

Open **http://localhost:3000** in **Chrome or Edge**. The home page lists your projects: press **New project** (or pick an example in any subject), allow the microphone, then press the mic button (or the spacebar) and say a command. Each project keeps its own Replays and the last thing drawn, saved in this browser; the logo on a board takes you back home.

No `.env` file and no keys are needed. For natural speech, copy `.env.example` to `.env` and add one API key (Claude, OpenAI or Gemini) or point BoardBol at an open model running on your computer ([Ollama](#run-with-open-source-models-ollama)):

| Variable | What it turns on | Without it |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | **Natural speech.** Claude Haiku 5.5 reads each sentence with what's on the board and the last few turns, so teachers can talk freely: "only make an array of 10 elements", then "add some numbers", then "find the biggest one". It also tells teaching talk apart from requests | Built-in rule parser: the phrasings in the cheat sheet, with partial requests and "add some numbers" still working |
| `OPENAI_API_KEY` | **Natural speech with OpenAI** (`gpt-6-luna` by default; `OPENAI_MODEL` picks another). Same instructions and checks as Claude | Same as above |
| `GEMINI_API_KEY` | **Natural speech with Google Gemini** (`gemini-3.5-flash-lite` by default; `GEMINI_MODEL` picks another). Same instructions and checks as Claude | Same as above |
| `OLLAMA_MODEL` | **Natural speech with an open model**, on your own computer, with no key and nothing sent to the cloud. See below | Same as above |
| `SARVAM_API_KEY` | **Speech recognition by Sarvam** (`saaras:v4`), built for Indian English, Hindi and Hinglish, and working in any modern browser. The microphone is streamed through BoardBol's server, so the key never reaches the browser; Hindi comes back in Roman letters ("12 ko search karo"). If Sarvam refuses mid-class (bad key, no credit), BoardBol switches to the browser's recogniser by itself. The same key gives BoardBol **a natural Indian voice** (Bulbul) for spoken replies and "explain while you run": an English command is answered in English, a Hindi or Hinglish one in Hindi; lines are cached, so replays cost nothing, and while BoardBol speaks the microphone ignores what it hears | Chrome's built-in speech recognition, and the laptop's own voice |

### Choosing a model

Every model gets the same instructions and the same JSON schema (each provider's structured-output mode), and every answer is checked again on the server and in the browser before anything is drawn. Switching providers changes speed, cost and accuracy, never what the board is allowed to do. If more than one key is set, `LLM_PROVIDER` picks; otherwise the first in the order Claude, OpenAI, Gemini, Ollama is used. The command list in the app shows which model is active.

### Run with open-source models (Ollama)

BoardBol can understand free speech with any open model that [Ollama](https://ollama.com) serves, instead of Claude. Nothing leaves the computer and there is no key or bill.

1. Install Ollama and download a model (about 4 GB):

   ```bash
   ollama pull qwen3.5:4b
   ```

2. Add one line to `.env`:

   ```bash
   OLLAMA_MODEL=qwen3.5:4b
   ```

3. Start BoardBol as usual (`docker compose up --build`, or `npm run dev`). The cheat sheet says "Natural speech is on with qwen3.5:4b, running on this computer". The server loads the model when it starts, so the first sentence isn't slow.

How it differs from Claude:

- **Rules first.** A local model takes a few seconds per sentence (`qwen3.5:4b`: about 3.5 s on an Apple M5 with 16 GB), against about 1 second for Claude. So the cheat-sheet phrases are answered instantly by the rules, and only sentences the rules can't place ("how do I get from A to F the cheapest way", "what does chlorine look like") go to the model. Plain teaching talk isn't sent at all. Set `LLM_MODE=first` to send every sentence to the model.
- **Same safety net.** The model gets the same instructions and JSON schema as Claude (Ollama's structured outputs), and its answer is checked again on the server and in the browser, so it can't draw anything a Claude answer couldn't. If it's slow or down, the rules answer.
- **Thinking is off.** Newer open models (Qwen 3.5, Gemma 4, DeepSeek R1) can reason before answering, which adds seconds and isn't needed to map one sentence to an action. BoardBol asks Ollama not to think; `OLLAMA_THINK=true` turns it back on.

**Which model?** Measured on an Apple M5 MacBook with 16 GB, through BoardBol's own server, on 9 test sentences (fresh requests, a follow-up with board context, teaching talk to ignore, and an out-of-scope request):

| Model | Download | Correct | Typical answer | Notes |
| --- | --- | --- | --- | --- |
| **`qwen3.5:4b`** (recommended) | 4.0 GB | 9 / 9 | ~3.5 s | Best accuracy and the fastest of the accurate ones |
| `qwen2.5:7b` | 4.7 GB | 7 / 9 | ~5.5 s | Misses vague follow-ups ("put some numbers in it", "now from B") |
| `qwen3.5:9b` | 7.6 GB | 9 / 9 | ~12 s | As accurate as the 4b, too slow for a class on 16 GB |
| `lfm2.5:8b` | 5.2 GB | 5 / 9 | ~4 s | Fast, but invents graphs and acts on teaching talk |

Speed is set by the computer's memory bandwidth, not the JSON format: the 4b writes about 19 tokens a second on this machine and an answer is about 60 tokens. A Mac with more memory bandwidth (Pro or Max chips) or an NVIDIA GPU is several times faster. GLM and the newer DeepSeek models are offered on Ollama only as cloud models or at sizes far above 16 GB.

| Variable | Default | Meaning |
| --- | --- | --- |
| `LLM_PROVIDER` | `auto` | `auto` uses the first one set: Claude, OpenAI, Gemini, then Ollama; or force `anthropic`, `openai`, `gemini`, `ollama`, `none` |
| `OLLAMA_URL` | `http://localhost:11434` (Docker: the host) | Where Ollama listens; can be another machine on the network |
| `OLLAMA_TIMEOUT_MS` | `15000` | After this, the rules answer instead |
| `OLLAMA_KEEP_ALIVE` | `4h` | How long Ollama keeps the model loaded between sentences |
| `OLLAMA_THINK` | `false` | Let a thinking model reason before answering (slower) |
| `LLM_MODE` | `fallback` for Ollama, `first` for Claude | When the model is asked |

On Linux, Ollama listens only on 127.0.0.1 by default; for Docker, start it with `OLLAMA_HOST=0.0.0.0 ollama serve`. `GET /api/health` shows which model is in use and why it isn't ready (Ollama not running, model not downloaded).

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

With a model set up (a Claude, OpenAI or Gemini key, or an Ollama model; see above), just talk: BoardBol works out what you want from the sentence, the board and what you said before, and runs several steps if one sentence asks for them ("make an array 1 to 10 and search for 7"). Short playback words (pause, slower, next, undo) are handled instantly on the laptop. Normal teaching talk is ignored silently. Without one, the phrasings below work. Starting with **"Board, …"** works in both. The list is in the app: press the speech-bubble button or "?".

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
| explain for loop from 1 to 5 · sum of 1 to 10 using a for loop · while loop countdown from 5 · multiplication table of 7 · nested loop | **Code in memory**: the program runs line by line; each variable is a box on the stack, every loop check shows `i < 5 → 2 < 5 → true`, arrays sit on the heap with an arrow from their variable, and output appears in a terminal |
| show how a function works · factorial of 4 using recursion · fibonacci of 5 · pass an array to a function | **The call stack**: every call puts a new frame on top with its parameters; `return` shows the value going back and removes the frame. Recursion grows the stack to the base case and unwinds it (`return n * fact(n - 1) → 3 * 2 → 6`). An array passed to a function is the same block on the heap: both frames hold its address |
| show it in Python · convert to Java · python mein dikhao | The same program in another language, run with that language's rules (Python keeps `i` after the loop; C and Java remove it) |

**Your own code.** The `</>` button in the dock opens an editor. Type or paste a short program in C, Java or Python and press Run (Ctrl + Enter). BoardBol reads and runs it itself, so no AI is involved and the result is always what the computer would do. Supported: whole numbers, booleans, int arrays, `if / else`, `for`, `while`, `for x in arr`, `break`, `continue`, printing, and functions (including recursion) with int, boolean or array parameters. Anything else (input, decimals, classes, globals) gets a plain message pointing at the line. Errors while running, such as an index out of bounds, division by zero or a loop that never ends, are shown as a red step that explains the cause.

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
    → Claude, OpenAI, Gemini or an Ollama model: sentence + board state + recent turns → 0–4 actions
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
