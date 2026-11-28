import { useEffect, useState } from 'react';
import { t } from '../core/messages';
import { useBoard } from '../store/board';

const FADE_AFTER_MS = 4000;

/** Underline the words the vocabulary fix changed, e.g. "<u>binary</u> search for 12". */
function withCorrections(text: string, corrected: string[] | undefined) {
  if (!corrected?.length) return text;
  const fixes = new Set(corrected.map((w) => w.toLowerCase()));
  return text.split(/(\s+)/).map((part, i) => {
    // Underline only the word, not quotes or commas stuck to it.
    const [, lead = '', word = '', trail = ''] = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(part) ?? [];
    if (!fixes.has(word.toLowerCase())) return part;
    return (
      <span key={i}>
        {lead}
        <u>{word}</u>
        {trail}
      </span>
    );
  });
}

/**
 * Caption bar above the dock (T10): the live transcript in grey while the user
 * speaks, then the understood command or reply in bold. Fades after 4 seconds.
 */
export function Captions() {
  const interim = useBoard((s) => s.caption.interim);
  const reply = useBoard((s) => s.caption.reply);
  const lang = useBoard((s) => s.lastLanguage);
  const demo = useBoard((s) => s.demoRunning);
  const [fadedId, setFadedId] = useState<number | null>(null);

  useEffect(() => {
    if (!reply) return;
    const id = reply.id;
    const timer = window.setTimeout(() => setFadedId(id), FADE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [reply]);

  const showReply = reply !== null && reply.id !== fadedId;
  const visible = interim !== '' || showReply;

  return (
    <div className={`captions ${visible ? 'is-visible' : ''}`} aria-live="polite">
      {interim ? (
        <p className="caption-interim">
          {demo && <span className="caption-tag">{t('caption.demo')}</span>}
          {interim}
        </p>
      ) : (
        reply && (
          <p className={`caption-reply tone-${reply.tone ?? 'info'}`}>
            {withCorrections(t(reply.key, reply.vars, lang), reply.corrected)}
          </p>
        )
      )}
    </div>
  );
}
