import { useEffect, useRef, useState } from 'react';
import { t } from '../core/messages';
import { ProgramError, type Lang, type Program } from '../core/program/ast';
import { guessLang, parseProgram } from '../core/program/parse';
import { programText } from '../core/program/render';
import type { Intent } from '../core/types';
import { useBoard } from '../store/board';
import { load, save } from '../store/persist';
import { pipeline } from '../store/pipeline';
import { CloseIcon, ReplayIcon } from './icons';

const DRAFT_KEY = 'boardbol.codeDraft';
const LANG_NAME: Record<Lang, string> = { c: 'C', java: 'Java', python: 'Python' };
const isDraft = (v: unknown): v is { text: string; lang: Lang | 'auto' } => !!v && typeof (v as { text?: unknown }).text === 'string';

/** Run typed code through the same pipeline as voice, so it lands in Replays and undo works. */
function runTypedCode(source: string, lang: Lang): void {
  const intent: Intent = {
    action: 'create',
    scene: 'code',
    params: { source, srcLang: lang },
    language: 'en',
    confidence: 1,
    source: 'rules',
    corrected: [],
    raw: t('editor.raw', { lang: LANG_NAME[lang] }),
    addressed: true,
  };
  pipeline.dispatch(intent);
}

/**
 * Left drawer: paste or type a short program in C, Java or Python and run
 * it step by step. Errors point at the line, in plain words. The model is
 * never asked: BoardBol reads and runs the code itself.
 */
export function CodeEditor() {
  const open = useBoard((s) => s.codeEditorOpen);
  const toggle = useBoard((s) => s.toggleCodeEditor);
  const [draft, setDraft] = useState(() => load(DRAFT_KEY, { text: '', lang: 'auto' as Lang | 'auto' }, isDraft));
  const [error, setError] = useState<ProgramError | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    save(DRAFT_KEY, draft);
  }, [draft]);

  useEffect(() => {
    if (!open) return;
    area.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, toggle]);

  if (!open) return null;

  const lang: Lang = draft.lang === 'auto' ? guessLang(draft.text) : draft.lang;

  const run = () => {
    if (!draft.text.trim()) return;
    try {
      parseProgram(draft.text, lang);
    } catch (e) {
      if (e instanceof ProgramError) {
        setError(e);
        return;
      }
      throw e;
    }
    setError(null);
    runTypedCode(draft.text, lang);
  };

  // Start from the program on the board (a built-in one), in the language chosen.
  const fromBoard = () => {
    const s = useBoard.getState();
    if (s.scene !== 'code' || !s.params.program) return;
    const shown = (s.params.display as Lang | undefined) ?? s.codeLang;
    const target = draft.lang === 'auto' ? shown : draft.lang;
    setDraft({ text: programText(s.params.program as Program, target), lang: target });
    setError(null);
  };

  const lines = Math.max(draft.text.split('\n').length, 12);
  const hasProgram = useBoard.getState().scene === 'code';

  return (
    <aside className="panel code-editor" aria-label={t('editor.title')}>
      <div className="replays-head">
        <h2 className="replays-title">{t('editor.title')}</h2>
        <button type="button" className="icon-button" onClick={() => toggle(false)} aria-label={t('cheat.close')}>
          <CloseIcon size={16} />
        </button>
      </div>
      <p className="replays-sub">{t('editor.sub')}</p>
      <div className="editor-langs" role="radiogroup" aria-label={t('editor.lang')}>
        {(['auto', 'c', 'java', 'python'] as const).map((l) => (
          <button key={l} type="button" role="radio" aria-checked={draft.lang === l} className={`speed-option ${draft.lang === l ? 'is-on' : ''}`} onClick={() => setDraft({ ...draft, lang: l })}>
            {l === 'auto' ? t('editor.auto', { lang: LANG_NAME[lang] }) : LANG_NAME[l]}
          </button>
        ))}
      </div>
      <div className="editor-box">
        <pre className="editor-gutter" aria-hidden="true">
          {Array.from({ length: lines }, (_, i) => (error && error.line === i + 1 ? '▶' : '') + (i + 1)).join('\n')}
        </pre>
        <textarea
          ref={area}
          className="editor-text"
          spellCheck={false}
          value={draft.text}
          placeholder={t('editor.placeholder')}
          aria-label={t('editor.title')}
          onChange={(e) => {
            setDraft({ ...draft, text: e.target.value });
            setError(null);
          }}
          onKeyDown={(e) => {
            // Ctrl/Cmd+Enter runs; Tab indents instead of leaving the box.
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              run();
            } else if (e.key === 'Tab') {
              e.preventDefault();
              const el = e.currentTarget;
              const { selectionStart: a, selectionEnd: b } = el;
              const text = `${draft.text.slice(0, a)}    ${draft.text.slice(b)}`;
              setDraft({ ...draft, text });
              requestAnimationFrame(() => el.setSelectionRange(a + 4, a + 4));
            }
            e.stopPropagation(); // keep the spacebar for typing, not the mic
          }}
          rows={lines}
        />
      </div>
      {error && (
        <p className="editor-error" role="alert">
          {t('code.parseError', { line: error.line, reason: error.reason })}
        </p>
      )}
      <div className="editor-actions">
        <button type="button" className="replay-play" onClick={run} disabled={!draft.text.trim()}>
          <ReplayIcon size={14} />
          {t('editor.run')}
        </button>
        <span className="editor-hint">{t('editor.hint')}</span>
        {hasProgram && (
          <button type="button" className="text-button" onClick={fromBoard}>
            {t('editor.fromBoard')}
          </button>
        )}
      </div>
    </aside>
  );
}
