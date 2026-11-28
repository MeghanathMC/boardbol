import { getScene } from '../scenes/registry';
import { useBoard } from '../store/board';
import { themeVars } from '../theme/useTheme';

/** Draws the current step of the current scene inside the canvas stage. */
export function SceneView() {
  const scene = useBoard((s) => s.scene);
  const step = useBoard((s) => s.steps[s.stepIndex]);
  const buildNonce = useBoard((s) => s.buildNonce);
  const motion = useBoard((s) => s.motion);
  const speed = useBoard((s) => s.speed);

  if (!scene || !step) return null;
  const def = getScene(scene);
  if (!def) return null;
  const { Renderer } = def;

  // A new draw, replay, undo or redo remounts the renderer so builds start fresh.
  return (
    <Renderer
      key={`${scene}-${buildNonce}`}
      step={step}
      theme={themeVars}
      animate={motion === 'forward'}
      speed={speed}
    />
  );
}
