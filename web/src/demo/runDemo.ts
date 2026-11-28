/**
 * Plays DEMO_SCRIPT through the real pipeline (T33), waiting for each scene to
 * finish before the next line. Works with the mic off; stops on request.
 */
import { STEP_MS } from '../core/types';
import { useBoard } from '../store/board';
import { pipeline } from '../store/pipeline';
import { DEMO_SCRIPT, type DemoLine } from './script';

/** How long the grey "typed" caption shows before the line is acted on. */
const SHOW_LINE_MS = 1100;
const POLL_MS = 100;

let runId = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True while this run is still the current one. */
const alive = (id: number) => id === runId && useBoard.getState().demoRunning;

/** Wait until the player has finished the scene, then let the last step sit. */
async function waitForScene(id: number, pauseAfter: number): Promise<void> {
  while (alive(id) && useBoard.getState().playing) await sleep(POLL_MS);
  const s = useBoard.getState();
  const last = s.steps[s.stepIndex];
  const hold = (last?.holdMs ?? STEP_MS) / s.speed;
  await sleep(hold + pauseAfter);
}

async function playLine(id: number, line: DemoLine): Promise<void> {
  const s = useBoard.getState();
  s.setInterim(line.transcript);
  await sleep(SHOW_LINE_MS);
  if (!alive(id)) return;
  s.setInterim('');
  await pipeline.handleUtterance([{ transcript: line.transcript, confidence: 1 }], { source: 'demo' });
  await waitForScene(id, line.pauseAfter ?? 1200);
}

export async function runDemo(script: DemoLine[] = DEMO_SCRIPT): Promise<void> {
  const id = ++runId;
  const s = useBoard.getState();
  s.setDemoRunning(true);
  s.setSpeed(1);
  s.clear();
  try {
    for (const line of script) {
      if (!alive(id)) return;
      await playLine(id, line);
    }
  } finally {
    if (id === runId) useBoard.getState().setDemoRunning(false);
  }
}

export function stopDemo(): void {
  runId++;
  const s = useBoard.getState();
  if (!s.demoRunning) return;
  s.setDemoRunning(false);
  s.setInterim('');
  s.pause();
}
