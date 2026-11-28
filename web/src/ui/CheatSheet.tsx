import { useEffect } from 'react';
import { controlExamples } from '../core/commonRules';
import { t } from '../core/messages';
import { SCENES } from '../scenes/registry';
import { useBoard } from '../store/board';

/** Teaching order for the cheat sheet; scenes not listed (new ones) go at the end. */
const DISPLAY_ORDER = ['array', 'binary_search', 'linear_search', 'linked_list', 'right_triangle'];
const rank = (id: string) => {
  const i = DISPLAY_ORDER.indexOf(id);
  return i < 0 ? DISPLAY_ORDER.length : i;
};

/** Built from each scene's `examples` (T34): a new scene shows up here by itself. */
const GROUPS = [
  ...[...SCENES]
    .sort((a, b) => rank(a.id) - rank(b.id))
    .map((s) => ({ titleKey: `scene.${s.id}`, examples: s.examples })),
  { titleKey: 'cheat.controls', examples: controlExamples },
];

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
      <div className="cheat-body">
        {GROUPS.map((g) => (
          <section key={g.titleKey} className="cheat-group">
            <h3 className="cheat-group-title">{t(g.titleKey)}</h3>
            <ul className="cheat-list">
              {g.examples.map((ex) => (
                <li key={ex}>
                  <span className="cheat-wake">{t('cheat.wake')}</span> {ex}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="cheat-hinglish">{t('cheat.hinglish')}</p>
      </div>
      {aiStatus !== 'unknown' && (
        <p className={`ai-badge ${aiStatus === 'ready' ? 'is-on' : ''}`}>
          {t(aiStatus === 'ready' ? 'ai.ready' : 'ai.keyNotSet')}
        </p>
      )}
    </div>
  );
}
