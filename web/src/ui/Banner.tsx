import { t } from '../core/messages';
import { useBoard, type BannerKind } from '../store/board';
import { CloseIcon } from './icons';

interface BannerProps {
  onDemo(): void;
}

/** Banners that offer the demo, because voice can't work right now. */
const OFFERS_DEMO: Record<BannerKind, boolean> = {
  micBlocked: true,
  unsupportedBrowser: true,
  network: false,
};

/**
 * Top-centre banner for problems the user must fix outside BoardBol (T31):
 * mic blocked, unsupported browser, speech service offline. The canvas is
 * kept; the demo stays one click away.
 */
export function Banner({ onDemo }: BannerProps) {
  const banner = useBoard((s) => s.banner);
  const lang = useBoard((s) => s.lastLanguage);
  const setBanner = useBoard((s) => s.setBanner);
  if (!banner) return null;

  return (
    <div className="panel banner" role="alert">
      <span className="banner-dot" aria-hidden="true" />
      <span className="banner-text">{t(banner, undefined, lang)}</span>
      {OFFERS_DEMO[banner] && (
        <button
          type="button"
          className="banner-action"
          onClick={() => {
            setBanner(null);
            onDemo();
          }}
        >
          {t('banner.demo', undefined, lang)}
        </button>
      )}
      <button
        type="button"
        className="icon-button"
        aria-label={t('banner.close')}
        title={t('banner.close')}
        onClick={() => setBanner(null)}
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
}
