# BoardBol

Speak a DSA or maths concept and watch it animate on a whiteboard-style canvas. No typing, and no API keys needed.

> "Board, make an array of 10 elements, 5 to 14"
> "Board, binary search for 12"

## Run it

You need Docker with Compose v2.24 or later.

```bash
git clone <repo-url> boardbol
cd boardbol
docker compose up --build
```

Open **http://localhost:3000** in **Chrome or Edge**, allow the microphone, then press the mic button (or the spacebar).

No `.env` file is needed. To turn on the optional cloud features, copy `.env.example` to `.env` and add your keys:

| Variable | What it turns on | Without it |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Claude understands sentences the built-in rules miss | Rule parser only. The cheat sheet shows "AI fallback: key not set" |
| `SARVAM_API_KEY` | Sarvam Saaras v4 speech recognition (better Indian English and Hinglish) | Chrome's built-in speech recognition |

### Without a microphone

Press **Demo** in the bottom toolbar. It plays the full flow from scripted sentences, through the same pipeline that live voice uses.

## Voice commands

Start every command with **"Board"**. Speech without it never changes the canvas.

| Say | What happens |
| --- | --- |
| Board, make an array of 10 elements, 5 to 14 | Draws 10 boxes with indexes |
| Board, binary search for 12 | Animates low, mid and high step by step |
| Board, linear search for 8 | Checks box by box from index 0 |
| Board, sort it | Sorts the current array |
| Board, change 14 to 40 / add 20 at the end / make the middle box red | Edits the array |
| Board, linked list 3, 7, 9 · Board, insert 5 after 3 | Draws a list, then animates the insert |
| Board, right triangle with sides 3 and 4, show squares | Pythagoras with area squares |
| Board, slower / faster / pause / play / next step / go back / replay | Playback |
| Board, explain while you run | Speaks each step aloud |
| Board, undo / redo / clear | History |

Hinglish works too: "Board, das elements ka array banao, 1 se 10", "Board, 12 ko search karo".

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
| `npm test` | Vitest unit tests (parser, scenes, pipeline) |
| `npm run lint` | ESLint |
| `npm start` | Runs the built server on :3000 |

## How it's built

React 18, TypeScript and Vite in `web/`, and Node 20 with Express in `server/`. Every input, whether live voice, demo mode or tests, goes through one function, `handleUtterance()`, in `web/src/core/pipeline.ts`. The `core/` folder is pure TypeScript with no React or browser APIs. Each scene is a plugin folder under `web/src/scenes/`.

See `BoardBol v1 — Technical Task Document.md` for the full design and task list, and `BoardBol — Prototype PRD.md` for the product spec.
