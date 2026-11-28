import { t } from '../core/messages';
import { useBoard } from '../store/board';

/** Bottom left: "Step 3 of 5", the current step's comparison text, speed. */
export function StepPanel() {
  const steps = useBoard((s) => s.steps);
  const stepIndex = useBoard((s) => s.stepIndex);
  const speed = useBoard((s) => s.speed);
  const lang = useBoard((s) => s.lastLanguage);

  if (steps.length === 0) return null;
  const step = steps[stepIndex];

  return (
    <div className="panel step-panel" aria-live="polite">
      <div className="step-head">
        <span className="step-counter">
          {t('step.counter', { n: stepIndex + 1, total: steps.length }, lang)}
        </span>
        <span className="step-speed">{t('step.speed', { speed })}</span>
      </div>
      {step?.captionKey && (
        <p className="step-text">{t(step.captionKey, step.captionVars, lang)}</p>
      )}
    </div>
  );
}
