import { useEffect, useState } from 'react';
import { t } from '../core/messages';
import { useBoard, type ReplayEntry } from '../store/board';
import { CloseIcon, ReplayIcon, ToEndIcon } from './icons';

/** "just now", "4 min ago", "2 h ago", "yesterday", "3 Dec". */
function ago(at: number, now: number): string {
  const min = Math.floor((now - at) / 60000);
  if (min < 1) return t('replays.justNow');
  if (min < 60) return t('replays.minAgo', { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t('replays.hAgo', { n: h });
  if (h < 48) return t('replays.yesterday');
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function Row({ entry, active, now }: { entry: ReplayEntry; active: boolean; now: number }) {
  const { playReplay, removeReplay } = useBoard.getState();
  const domain = entry.domain ? t(`domain.${entry.domain}`) : '';
  const steps = entry.steps.length;
  return (
    <li className={`replay-row ${active ? 'is-active' : ''}`}>
      <div className="replay-main">
        <p className="replay-meta">
          {domain && <span className="replay-domain">{domain}</span>}
          <span>{t(`scene.${entry.scene}`)}</span>
          <span aria-hidden="true">·</span>
          <span>{ago(entry.at, now)}</span>
        </p>
        <p className="replay-label">{entry.label}</p>
        {entry.said.trim() && entry.said.trim().toLowerCase() !== entry.label.toLowerCase() && (
          <p className="replay-said">“{entry.said.trim()}”</p>
        )}
      </div>
      <div className="replay-actions">
        <button type="button" className="replay-play" onClick={() => playReplay(entry.id, 'start')} aria-label={t('replays.playAria', { label: entry.label })}>
          <ReplayIcon size={14} />
          {t('replays.play')}
        </button>
        {steps > 1 && (
          <button type="button" className="text-button replay-end" onClick={() => playReplay(entry.id, 'end')} aria-label={t('replays.endAria', { label: entry.label })}>
            <ToEndIcon size={14} />
            {t('replays.end')}
          </button>
        )}
        <button type="button" className="icon-button replay-remove" onClick={() => removeReplay(entry.id)} aria-label={t('replays.remove', { label: entry.label })} data-tip={t('replays.removeTip')}>
          <CloseIcon size={14} />
        </button>
      </div>
    </li>
  );
}

/**
 * Right-side list of every animation drawn, newest first. Replaying uses the
 * saved steps, so it's instant, works offline and never asks the model again.
 */
export function ReplaysPanel() {
  const open = useBoard((s) => s.replaysOpen);
  const replays = useBoard((s) => s.replays);
  // Picked from the list, or just drawn (the newest entry holds the board's own steps).
  const active = useBoard((s) => s.activeReplay ?? s.replays.find((r) => r.steps === s.steps)?.id ?? null);
  const { toggleReplays, clearReplays } = useBoard.getState();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggleReplays(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, toggleReplays]);

  if (!open) return null;

  return (
    <aside className="panel replays" aria-label={t('replays.title')}>
      <div className="replays-head">
        <h2 className="replays-title">{t('replays.title')}</h2>
        <button type="button" className="icon-button" onClick={() => toggleReplays(false)} aria-label={t('cheat.close')}>
          <CloseIcon size={16} />
        </button>
      </div>
      <p className="replays-sub">{t('replays.sub')}</p>
      {replays.length === 0 ? (
        <p className="replays-empty">{t('replays.empty')}</p>
      ) : (
        <>
          <ul className="replays-list">
            {replays.map((r) => (
              <Row key={r.id} entry={r} active={r.id === active} now={now} />
            ))}
          </ul>
          <button type="button" className="text-button replays-clear" onClick={clearReplays}>
            {t('replays.clear')}
          </button>
        </>
      )}
    </aside>
  );
}
