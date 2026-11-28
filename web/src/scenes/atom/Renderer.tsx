import { motion } from 'framer-motion';
import { t } from '../../core/messages';
import { timing } from '../shared/anim';
import type { RendererProps } from '../types';
import { SHELL_NAMES, shells, valency, type AtomStepData } from './steps';

const CX = 430;
const CY = 330;
const NUCLEUS_R = 52;
const SHELL_R = [100, 150, 200, 250];
const CARD_X = 800;

export function AtomRenderer({ step, animate, speed }: RendererProps<AtomStepData>) {
  const { element, filled, phase } = step.data;
  const tm = timing(animate, speed);
  const s = shells(element.z);
  const neutrons = element.mass - element.z;
  const { valence, valency: v } = valency(element.z);

  return (
    <g>
      {/* Shell rings */}
      {phase >= 2 &&
        s.map((_, i) => (
          <motion.g key={`ring-${i}`} initial={tm.animate && phase === 2 ? { opacity: 0, scale: 0.6 } : false} animate={{ opacity: 1, scale: 1 }} transition={tm.t(i * 0.2, 0.4)} style={{ originX: `${CX}px`, originY: `${CY}px` }}>
            <circle cx={CX} cy={CY} r={SHELL_R[i]} fill="none" strokeWidth={2.5} strokeDasharray="4 6" style={{ stroke: 'var(--muted)' }} />
            {/* Just outside the ring, so electrons passing on the ring never cover it */}
            <text x={CX + ((SHELL_R[i] as number) + 18) * Math.cos(-1)} y={CY + ((SHELL_R[i] as number) + 18) * Math.sin(-1)} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700} style={{ fill: 'var(--muted)' }}>
              {SHELL_NAMES[i]}
            </text>
          </motion.g>
        ))}

      {/* Electrons, shell by shell; filled shells turn slowly */}
      {s.slice(0, filled).map((count, i) => {
        const r = SHELL_R[i] as number;
        const fillingNow = tm.animate && phase === 3 && i === filled - 1;
        return (
          <motion.g
            key={`shell-${i}`}
            initial={false}
            animate={{ rotate: 360 }}
            transition={{ duration: 40 + i * 12, ease: 'linear', repeat: Infinity }}
            style={{ originX: `${CX}px`, originY: `${CY}px` }}
          >
            {Array.from({ length: count }, (_, k) => {
              const a = -Math.PI / 2 + (2 * Math.PI * k) / count;
              return (
                <motion.circle
                  key={`e-${i}-${k}`}
                  cx={CX + r * Math.cos(a)}
                  cy={CY + r * Math.sin(a)}
                  r={11}
                  strokeWidth={2}
                  style={{ fill: 'var(--accent)', stroke: 'var(--panel)' }}
                  initial={fillingNow ? { opacity: 0, scale: 0.2 } : false}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={fillingNow ? tm.t(0.2 + k * 0.25, 0.3) : { duration: 0 }}
                />
              );
            })}
          </motion.g>
        );
      })}

      {/* Nucleus */}
      <motion.g initial={tm.animate && phase === 1 ? { opacity: 0, scale: 0.3 } : false} animate={{ opacity: 1, scale: 1 }} transition={tm.t(0, 0.5)} style={{ originX: `${CX}px`, originY: `${CY}px` }}>
        <circle cx={CX} cy={CY} r={NUCLEUS_R} strokeWidth={3} style={{ fill: 'var(--c-orange)', stroke: 'var(--text)' }} />
        <text x={CX} y={CY - 13} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700} style={{ fill: 'var(--on-fill)' }}>
          {t('atom.p', { p: element.z })}
        </text>
        <text x={CX} y={CY + 15} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700} style={{ fill: 'var(--on-fill)' }}>
          {t('atom.n', { n: neutrons })}
        </text>
      </motion.g>

      {/* Element card, like a periodic-table tile */}
      <g>
        <rect x={CARD_X} y={110} width={300} height={300} rx={18} strokeWidth={3} style={{ fill: 'var(--panel)', stroke: 'var(--text)' }} />
        <text x={CARD_X + 24} y={150} fontSize={28} fontWeight={600} style={{ fill: 'var(--muted)' }}>
          {element.z}
        </text>
        <text x={CARD_X + 276} y={150} textAnchor="end" fontSize={24} style={{ fill: 'var(--muted)' }}>
          {element.mass}
        </text>
        <text x={CARD_X + 150} y={250} textAnchor="middle" dominantBaseline="central" fontSize={110} fontWeight={700} style={{ fill: 'var(--text)' }}>
          {element.symbol}
        </text>
        <text x={CARD_X + 150} y={350} textAnchor="middle" fontSize={32} fontWeight={600} style={{ fill: 'var(--text)' }}>
          {element.name}
        </text>
        <text x={CARD_X + 150} y={388} textAnchor="middle" fontSize={24} style={{ fill: 'var(--muted)' }}>
          {t('atom.cardConfig', { config: s.slice(0, filled).join(', ') || '—' })}
        </text>
      </g>

      {phase === 4 && (
        <motion.g initial={tm.animate ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} transition={tm.t(0.2, 0.4)}>
          <text x={CARD_X} y={470} fontSize={28} fontWeight={600} style={{ fill: 'var(--text)' }}>
            {t('atom.valenceLine', { valence })}
          </text>
          <text x={CARD_X} y={512} fontSize={28} fontWeight={600} style={{ fill: 'var(--text)' }}>
            {t('atom.valencyLine', { valency: v })}
          </text>
        </motion.g>
      )}
    </g>
  );
}
