/** Physics: projectile motion from launch speed and angle. Pure. */
import { z } from 'zod';
import type { Step, Validation } from '../../core/types';

export const G = 9.8;
export const DEFAULT_SPEED = 20;
export const DEFAULT_ANGLE = 45;
export const SPEED_RANGE = [1, 50] as const;
export const ANGLE_RANGE = [5, 85] as const;

export interface ProjectileParams {
  speed?: number;
  angle?: number;
}

export interface Motion {
  u: number;
  angle: number;
  ux: number;
  uy: number;
  /** Time of flight (s). */
  T: number;
  /** Maximum height (m). */
  H: number;
  /** Horizontal range (m). */
  R: number;
}

/** The textbook formulas, ground to ground, no air resistance. */
export function projectile(u: number, angleDeg: number): Motion {
  const th = (angleDeg * Math.PI) / 180;
  const ux = u * Math.cos(th);
  const uy = u * Math.sin(th);
  return {
    u,
    angle: angleDeg,
    ux,
    uy,
    T: (2 * uy) / G,
    H: (uy * uy) / (2 * G),
    R: (u * u * Math.sin(2 * th)) / G,
  };
}

/** Position at time t (m), y up. */
export const positionAt = (m: Motion, t: number) => ({ x: m.ux * t, y: m.uy * t - (G * t * t) / 2 });

export type ProjectilePhase = 1 | 2 | 3 | 4 | 5;

export interface ProjectileStepData {
  motion: Motion;
  /** 1 launch, 2 velocity split, 3 flight, 4 max height, 5 range and time. */
  phase: ProjectilePhase;
  usedDefaults: boolean;
}

export const projectileSchema = z
  .object({ speed: z.number().optional(), angle: z.number().optional() })
  .passthrough();

export function validateProjectile(p: ProjectileParams): Validation {
  const u = p.speed ?? DEFAULT_SPEED;
  const a = p.angle ?? DEFAULT_ANGLE;
  if (u < SPEED_RANGE[0] || u > SPEED_RANGE[1] || a < ANGLE_RANGE[0] || a > ANGLE_RANGE[1]) {
    return {
      ok: false,
      errorKey: 'projRange',
      vars: { umin: SPEED_RANGE[0], umax: SPEED_RANGE[1], amin: ANGLE_RANGE[0], amax: ANGLE_RANGE[1] },
    };
  }
  return { ok: true };
}

export function resolveProjectile(p: ProjectileParams): ProjectileParams & { usedDefaults: boolean } {
  return {
    speed: p.speed ?? DEFAULT_SPEED,
    angle: p.angle ?? DEFAULT_ANGLE,
    usedDefaults: p.speed === undefined || p.angle === undefined,
  };
}

const f1 = (n: number) => Math.round(n * 10) / 10;
const f2 = (n: number) => Math.round(n * 100) / 100;

export function buildProjectileSteps(p: ProjectileParams & { usedDefaults?: boolean }): Step<ProjectileStepData>[] {
  const m = projectile(p.speed ?? DEFAULT_SPEED, p.angle ?? DEFAULT_ANGLE);
  const vars = { u: m.u, angle: m.angle, ux: f1(m.ux), uy: f1(m.uy), H: f1(m.H), R: f1(m.R), T: f2(m.T) };
  const usedDefaults = p.usedDefaults ?? false;
  const step = (phase: ProjectilePhase, captionKey: string, holdMs: number): Step<ProjectileStepData> => ({
    id: `proj.${phase}`,
    data: { motion: m, phase, usedDefaults },
    captionKey,
    captionVars: vars,
    holdMs,
  });
  const steps = [
    step(1, usedDefaults ? 'proj.launchDefault' : 'proj.launch', 2000),
    step(2, 'proj.split', 2200),
    step(3, 'proj.fly', 3200),
    step(4, 'proj.height', 2200),
    step(5, 'proj.range', 2600),
  ];
  (steps[4] as Step).reply = { key: 'proj.done', vars, tone: 'success' };
  return steps;
}
