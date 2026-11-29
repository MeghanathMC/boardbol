import { useEffect, type ReactNode } from 'react';
import { t } from '../core/messages';
import { useBoard } from '../store/board';
import {
  ClearIcon,
  CodeIcon,
  CommandsIcon,
  DemoIcon,
  MicIcon,
  MicOffIcon,
  PauseIcon,
  PlayIcon,
  RedoIcon,
  ReplaysIcon,
  StepBackIcon,
  StepForwardIcon,
  UndoIcon,
} from './icons';
import { SpeedControl } from './SpeedControl';

interface DockProps {
  onMicToggle(): void;
  onDemo(): void;
}

interface DockButtonProps {
  tip: string;
  onClick(): void;
  disabled?: boolean;
  pressed?: boolean;
  children: ReactNode;
}

/** Icon button whose tooltip shows the matching voice command. */
function DockButton({ tip, onClick, disabled, pressed, children }: DockButtonProps) {
  return (
    <button
      type="button"
      className="icon-button dock-button"
      aria-label={tip}
      aria-pressed={pressed}
      data-tip={tip}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * Bottom-centre toolbar (T09). Voice is the main way in: these buttons are a
 * fallback, and their tooltips teach the matching voice command.
 */
export function Dock({ onMicToggle, onDemo }: DockProps) {
  const mic = useBoard((s) => s.mic);
  const playing = useBoard((s) => s.playing);
  const steps = useBoard((s) => s.steps);
  const stepIndex = useBoard((s) => s.stepIndex);
  const scene = useBoard((s) => s.scene);
  const canUndo = useBoard((s) => s.history.length > 0);
  const canRedo = useBoard((s) => s.future.length > 0);
  const cheatOpen = useBoard((s) => s.cheatSheetOpen);
  const demoRunning = useBoard((s) => s.demoRunning);
  const replaysOpen = useBoard((s) => s.replaysOpen);
  const codeOpen = useBoard((s) => s.codeEditorOpen);
  const replayCount = useBoard((s) => s.replays.length);
  const { back, next, play, pause, undo, redo, clear, toggleCheatSheet, toggleReplays, toggleCodeEditor } = useBoard.getState();

  const micOn = mic !== 'off';
  const hasSteps = steps.length > 1;

  // Spacebar toggles the mic, unless the user is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isTyping(e.target)) return;
      e.preventDefault();
      onMicToggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onMicToggle]);

  return (
    <nav className="panel dock" aria-label={t('dock.label')}>
      <DockButton tip={t('dock.back')} onClick={back} disabled={!hasSteps || stepIndex === 0}>
        <StepBackIcon size={18} />
      </DockButton>
      {playing ? (
        <DockButton tip={t('dock.pause')} onClick={pause}>
          <PauseIcon size={18} />
        </DockButton>
      ) : (
        <DockButton tip={t('dock.play')} onClick={play} disabled={!hasSteps}>
          <PlayIcon size={18} />
        </DockButton>
      )}
      <DockButton
        tip={t('dock.next')}
        onClick={next}
        disabled={!hasSteps || stepIndex >= steps.length - 1}
      >
        <StepForwardIcon size={18} />
      </DockButton>
      <SpeedControl />

      <span className="dock-divider" aria-hidden="true" />

      <button
        type="button"
        className={`mic-button mic-${mic}`}
        aria-label={micOn ? t('dock.micOff') : t('dock.micOn')}
        aria-pressed={micOn}
        data-tip={micOn ? t('dock.micOff') : t('dock.micOn')}
        onClick={onMicToggle}
      >
        {micOn ? <MicIcon size={22} /> : <MicOffIcon size={22} />}
      </button>

      <span className="dock-divider" aria-hidden="true" />

      <DockButton tip={t('dock.undo')} onClick={undo} disabled={!canUndo}>
        <UndoIcon size={18} />
      </DockButton>
      <DockButton tip={t('dock.redo')} onClick={redo} disabled={!canRedo}>
        <RedoIcon size={18} />
      </DockButton>
      <DockButton tip={t('dock.clear')} onClick={clear} disabled={scene === null}>
        <ClearIcon size={18} />
      </DockButton>

      <span className="dock-divider" aria-hidden="true" />

      <DockButton tip={demoRunning ? t('dock.demoStop') : t('dock.demo')} onClick={onDemo} pressed={demoRunning}>
        <DemoIcon size={18} />
      </DockButton>
      <DockButton tip={t('dock.code')} onClick={() => toggleCodeEditor()} pressed={codeOpen}>
        <CodeIcon size={18} />
      </DockButton>
      <DockButton tip={t('dock.replays', { n: replayCount })} onClick={() => toggleReplays()} pressed={replaysOpen}>
        <ReplaysIcon size={18} />
      </DockButton>
      <DockButton tip={t('dock.cheat')} onClick={() => toggleCheatSheet()} pressed={cheatOpen}>
        <CommandsIcon size={18} />
      </DockButton>
    </nav>
  );
}
