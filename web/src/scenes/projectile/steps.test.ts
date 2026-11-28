import { buildProjectileSteps, G, positionAt, projectile, resolveProjectile, validateProjectile } from './steps';

describe('projectile formulas', () => {
  it('45° at 20 m/s: R = 40.82 m, H = 10.20 m, T = 2.89 s', () => {
    const m = projectile(20, 45);
    expect(m.R).toBeCloseTo((20 * 20) / G, 2);
    expect(m.H).toBeCloseTo(10.204, 2);
    expect(m.T).toBeCloseTo(2.886, 2);
  });

  it('complementary angles give the same range', () => {
    expect(projectile(25, 30).R).toBeCloseTo(projectile(25, 60).R, 6);
  });

  it('45° gives the largest range for a given speed', () => {
    const r45 = projectile(15, 45).R;
    for (const a of [10, 30, 44, 46, 60, 80]) expect(projectile(15, a).R).toBeLessThan(r45);
  });

  it('the path lands at the range after the time of flight, peaking at H halfway', () => {
    const m = projectile(18, 40);
    const end = positionAt(m, m.T);
    expect(end.x).toBeCloseTo(m.R, 6);
    expect(end.y).toBeCloseTo(0, 6);
    expect(positionAt(m, m.T / 2).y).toBeCloseTo(m.H, 6);
  });
});

describe('projectile scene', () => {
  it('builds five steps ending with the result reply', () => {
    const steps = buildProjectileSteps(resolveProjectile({ speed: 20, angle: 45 }));
    expect(steps.map((s) => s.data.phase)).toEqual([1, 2, 3, 4, 5]);
    expect(steps.at(-1)?.reply).toMatchObject({ key: 'proj.done', vars: { R: 40.8, H: 10.2, T: 2.89 } });
  });

  it('fills a missing input with a default and says so', () => {
    const p = resolveProjectile({ angle: 30 });
    expect(p).toMatchObject({ speed: 20, angle: 30, usedDefaults: true });
    expect(buildProjectileSteps(p)[0]?.captionKey).toBe('proj.launchDefault');
  });

  it('refuses speeds and angles outside the classroom range', () => {
    expect(validateProjectile({ speed: 90, angle: 45 })).toMatchObject({ errorKey: 'projRange' });
    expect(validateProjectile({ speed: 10, angle: 90 })).toMatchObject({ errorKey: 'projRange' });
    expect(validateProjectile({ speed: 10, angle: 30 }).ok).toBe(true);
  });
});
