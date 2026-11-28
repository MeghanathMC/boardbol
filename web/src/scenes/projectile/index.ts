import type { SceneDefinition } from '../types';
import { ProjectileRenderer } from './Renderer';
import { projectileRules } from './rules';
import {
  buildProjectileSteps,
  projectileSchema,
  resolveProjectile,
  validateProjectile,
  type ProjectileParams,
  type ProjectileStepData,
} from './steps';

export const projectileScene: SceneDefinition<ProjectileParams, ProjectileStepData> = {
  id: 'projectile',
  domain: 'physics',
  label: 'Projectile motion',
  schema: projectileSchema,
  validate: (p) => validateProjectile(p),
  resolve: (p) => resolveProjectile(p),
  buildSteps: (p) => buildProjectileSteps(p),
  Renderer: ProjectileRenderer,
  rules: projectileRules,
  examples: ['throw a ball at 45 degrees at 20 metres per second', 'launch at 30 degrees, 25 m/s'],
};
