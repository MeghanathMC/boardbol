import { t } from '../core/messages';
import { useBoard } from '../store/board';
import { HelpIcon, MoonIcon, SunIcon } from './icons';

interface StatusClusterProps {
  /** The theme actually showing, so the toggle knows which way to flip. */
  resolvedTheme: 'light' | 'dark';
}

/** Top right: status pill, language badge, theme toggle, help. */
export function StatusCluster({ resolvedTheme }: StatusClusterProps) {
  const mic = useBoard((s) => s.mic);
  const demo = useBoard((s) => s.demoRunning);
  const thinking = useBoard((s) => s.thinking);
  const lastLanguage = useBoard((s) => s.lastLanguage);
  const setTheme = useBoard((s) => s.setTheme);
  const toggleCheatSheet = useBoard((s) => s.toggleCheatSheet);

  const toDark = resolvedTheme === 'light';

  return (
    <div className="status-cluster">
      <div
        className={`panel status-pill ${demo ? 'status-demo' : thinking ? 'status-thinking' : `status-${mic}`}`}
        role="status"
        aria-live="polite"
      >
        <span className="status-dot" aria-hidden="true" />
        {demo ? t('status.demo') : thinking ? t('status.thinking') : t(`status.${mic}`)}
      </div>

      <div className="panel status-tools">
        <span className="lang-badge" title={t('lang.label')}>
          {t(`lang.${lastLanguage}`)}
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label={toDark ? t('theme.toDark') : t('theme.toLight')}
          title={toDark ? t('theme.toDark') : t('theme.toLight')}
          onClick={() => setTheme(toDark ? 'dark' : 'light')}
        >
          {toDark ? <MoonIcon size={18} /> : <SunIcon size={18} />}
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={t('help')}
          title={t('help')}
          onClick={() => toggleCheatSheet()}
        >
          <HelpIcon size={18} />
        </button>
      </div>
    </div>
  );
}
