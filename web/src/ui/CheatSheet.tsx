import { useEffect } from 'react';
import { t } from '../core/messages';
import { useBoard } from '../store/board';

// Placeholder list. T34 builds this from each scene's `examples` in the registry.
const EXAMPLE_KEYS = ['cheat.ex1', 'cheat.ex2', 'cheat.ex3', 'cheat.ex4', 'cheat.ex5', 'cheat.ex6'];

/** Popover of example voice commands, opened from the dock or help button. */
export function CheatSheet() {
  const open = useBoard((s) => s.cheatSheetOpen);
  const toggle = useBoard((s) => s.toggleCheatSheet);
  const aiStatus = useBoard((s) => s.aiStatus);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, toggle]);

  if (!open) return null;

  return (
    <div className="panel cheat-sheet" role="dialog" aria-label={t('cheat.title')}>
      <div className="cheat-head">
        <h2 className="cheat-title">{t('cheat.title')}</h2>
        <button type="button" className="text-button" onClick={() => toggle(false)}>
          {t('cheat.close')}
        </button>
      </div>
      <ul className="cheat-list">
        {EXAMPLE_KEYS.map((k) => (
          <li key={k}>
            <span className="cheat-wake">{t('cheat.wake')}</span> {t(k)}
          </li>
        ))}
      </ul>
      {aiStatus !== 'unknown' && (
        <p className={`ai-badge ${aiStatus === 'ready' ? 'is-on' : ''}`}>
          {t(aiStatus === 'ready' ? 'ai.ready' : 'ai.keyNotSet')}
        </p>
      )}
    </div>
  );
}
