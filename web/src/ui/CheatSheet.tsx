import { useEffect } from 'react';
import { controlExamples } from '../core/commonRules';
import { t } from '../core/messages';
import type { Domain } from '../core/types';
import { SCENES } from '../scenes/registry';
import { useBoard } from '../store/board';

const DOMAIN_ORDER: Domain[] = ['cs', 'maths', 'physics', 'chemistry'];

/** Teaching order inside computer science; scenes not listed (new ones) go last. */
const SCENE_ORDER = ['array', 'binary_search', 'linear_search', 'sort', 'linked_list', 'graph'];
const rank = (id: string) => {
  const i = SCENE_ORDER.indexOf(id);
  return i < 0 ? SCENE_ORDER.length : i;
};

/**
 * Built from each scene's `examples`, grouped by domain: a new scene shows up
 * here by itself, under its subject.
 */
const DOMAINS = DOMAIN_ORDER.map((domain) => ({
  domain,
  scenes: SCENES.filter((s) => s.domain === domain).sort((a, b) => rank(a.id) - rank(b.id)),
})).filter((d) => d.scenes.length > 0);

/** Popover of example voice commands, opened from the dock or help button. */
export function CheatSheet() {
  const open = useBoard((s) => s.cheatSheetOpen);
  const toggle = useBoard((s) => s.toggleCheatSheet);
  const ai = useBoard((s) => s.ai);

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
        {DOMAINS.map((d) => (
          <section key={d.domain} className="cheat-domain">
            <h3 className="cheat-domain-title">{t(`domain.${d.domain}`)}</h3>
            {d.scenes.map((sc) => (
              <div key={sc.id} className="cheat-group">
                <p className="cheat-group-title">{t(`scene.${sc.id}`)}</p>
                <ul className="cheat-list">
                  {sc.examples.map((ex) => (
                    <li key={ex}>“{ex}”</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
        <section className="cheat-domain">
          <h3 className="cheat-domain-title">{t('cheat.controls')}</h3>
          <ul className="cheat-list">
            {controlExamples.map((ex) => (
              <li key={ex}>“{ex}”</li>
            ))}
          </ul>
        </section>
        <p className="cheat-hinglish">{t('cheat.hinglish')}</p>
      </div>
      {ai.status !== 'unknown' && (
        <p className={`ai-badge ${ai.status === 'ready' ? 'is-on' : ''}`}>
          {ai.status === 'ready'
            ? t(ai.provider === 'ollama' ? 'ai.readyLocal' : 'ai.ready', { model: ai.model ?? '' })
            : ai.status === 'unavailable'
              ? t('ai.unavailable', { detail: ai.detail ?? '' })
              : t('ai.keyNotSet')}
        </p>
      )}
    </div>
  );
}
