import { t } from '../core/messages';
import type { Lang } from '../core/program/ast';
import type { Intent } from '../core/types';
import { useBoard } from '../store/board';
import { pipeline } from '../store/pipeline';

const LANGS: { id: Lang; name: string }[] = [
  { id: 'c', name: 'C' },
  { id: 'java', name: 'Java' },
  { id: 'python', name: 'Python' },
];

/**
 * Shown while a program is on the board: switch C / Java / Python (the same
 * program, re-run with that language's rules), or open the code editor.
 */
export function CodeBar() {
  const scene = useBoard((s) => s.scene);
  const display = useBoard((s) => s.params.display as Lang | undefined);
  const editorOpen = useBoard((s) => s.codeEditorOpen);
  if (scene !== 'code') return null;

  const switchTo = (lang: Lang) => {
    if (lang === display) return;
    const intent: Intent = { action: 'edit', scene: 'code', params: { lang }, language: 'en', confidence: 1, source: 'rules', corrected: [], raw: t('code.showIn', { lang: LANGS.find((l) => l.id === lang)?.name ?? lang }), addressed: true };
    pipeline.dispatch(intent);
  };

  return (
    <div className="panel code-bar" role="group" aria-label={t('editor.lang')}>
      {LANGS.map((l) => (
        <button key={l.id} type="button" className={`speed-option code-tab ${display === l.id ? 'is-on' : ''}`} aria-pressed={display === l.id} onClick={() => switchTo(l.id)}>
          {l.name}
        </button>
      ))}
      <span className="dock-divider" aria-hidden="true" />
      <button type="button" className={`text-button code-edit ${editorOpen ? 'is-on' : ''}`} onClick={() => useBoard.getState().toggleCodeEditor()}>
        {t('editor.open')}
      </button>
    </div>
  );
}
