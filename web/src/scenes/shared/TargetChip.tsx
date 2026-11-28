import { motion } from 'framer-motion';
import type { Timing } from './anim';

interface TargetChipProps {
  label: string;
  x: number;
  y: number;
  tm: Timing;
}

/** A small "Find 12" tag above the array, so the class always sees what is being searched. */
export function TargetChip({ label, x, y, tm }: TargetChipProps) {
  const w = 28 + label.length * 15;
  return (
    <motion.g initial={tm.animate ? { opacity: 0, y: -8 } : false} animate={{ opacity: 1, y: 0 }} transition={tm.t(0, 0.3)}>
      <rect x={x} y={y} width={w} height={48} rx={24} style={{ fill: 'var(--accent)' }} />
      <text
        x={x + w / 2}
        y={y + 24}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={26}
        fontWeight={650}
        style={{ fill: 'var(--accent-contrast)' }}
      >
        {label}
      </text>
    </motion.g>
  );
}
