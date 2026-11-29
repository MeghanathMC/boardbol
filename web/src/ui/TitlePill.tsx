import { useState } from 'react';
import { t } from '../core/messages';
import { getScene } from '../scenes/registry';
import { useBoard } from '../store/board';
import { useProjects } from '../store/projects';
import { LogoMark } from './icons';

/** Top left: logo, board title (click to rename), current scene name. */
export function TitlePill() {
  const title = useBoard((s) => s.title);
  const scene = useBoard((s) => s.scene);
  const domain = scene ? getScene(scene)?.domain : undefined;
  const setTitle = useBoard((s) => s.setTitle);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const commit = () => {
    setTitle(draft.trim());
    setEditing(false);
  };

  return (
    <div className="panel title-pill">
      <button type="button" className="home-button" onClick={() => useProjects.getState().goHome()} aria-label={t('home.back')} data-tip={t('home.back')}>
        <span className="home-button-logo">
          <LogoMark />
        </span>
        <span className="home-button-back" aria-hidden="true">
          ←
        </span>
      </button>
      {editing ? (
        <input
          className="title-input"
          value={draft}
          autoFocus
          aria-label={t('renameBoard')}
          placeholder={t('untitled')}
          maxLength={60}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <button
          type="button"
          className="title-button"
          title={t('renameBoard')}
          onClick={() => {
            setDraft(title);
            setEditing(true);
          }}
        >
          {title || t('untitled')}
        </button>
      )}
      {scene && (
        <>
          <span className="title-sep" aria-hidden="true" />
          <span className="title-scene">
            {domain ? `${t(`domain.${domain}`)} · ` : ''}
            {t(`scene.${scene}`)}
          </span>
        </>
      )}
    </div>
  );
}
