import { motion, type Transition } from 'framer-motion';

interface PointerProps {
  /** Centre x of the cell it points at. */
  x: number;
  /** y of the arrow tip. */
  tipY: number;
  /** 'up': sits below and points up. 'down': sits above and points down. */
  direction: 'up' | 'down';
  label: string;
  colour?: string;
  transition: Transition;
  /** Animate in from this offset when it first appears. */
  enterFrom?: { y: number; opacity: number } | false;
  /** Small sideways nudge so two pointers on one cell stay readable. */
  nudge?: number;
}

/** A labelled arrow (low / mid / high / i) that slides between cells. */
export function Pointer({
  x,
  tipY,
  direction,
  label,
  colour = 'var(--accent)',
  transition,
  enterFrom = false,
  nudge = 0,
}: PointerProps) {
  const sign = direction === 'up' ? 1 : -1;
  const stem = 26;
  const head = 9;
  return (
    <motion.g
      initial={enterFrom ? { x: x + nudge, ...enterFrom } : false}
      animate={{ x: x + nudge, y: 0, opacity: 1 }}
      transition={transition}
    >
      <path
        d={`M 0 ${tipY} l ${-head} ${sign * head * 1.3} h ${head * 2} z`}
        style={{ fill: colour }}
      />
      <line
        x1={0}
        x2={0}
        y1={tipY + sign * head}
        y2={tipY + sign * (head + stem)}
        strokeWidth={3}
        strokeLinecap="round"
        style={{ stroke: colour }}
      />
      <text
        x={0}
        y={tipY + sign * (head + stem + 18)}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={24}
        fontWeight={600}
        style={{ fill: colour }}
      >
        {label}
      </text>
    </motion.g>
  );
}
