import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../core/messages';
import type { Domain, SceneId, Step } from '../core/types';
import { runDemo } from '../demo/runDemo';
import { getScene } from '../scenes/registry';
import { initialBoardState, useBoard } from '../store/board';
import { runSaid } from '../store/pipeline';
import { useProjects, type ProjectMeta } from '../store/projects';
import { BoardThumb } from './BoardThumb';
import { DemoIcon, LogoMark, MicIcon, MoonIcon, PlusIcon, SunIcon } from './icons';

interface QuickStart {
  id: string;
  domain: Domain;
  title: string;
  /** What the teacher would say; run through the rules, no AI needed. */
  said: string[];
}

const QUICK_STARTS: QuickStart[] = [
  { id: 'loop', domain: 'cs', title: 'For loop in memory', said: ['sum of 1 to 5 using a for loop'] },
  { id: 'recursion', domain: 'cs', title: 'Recursion and the call stack', said: ['factorial of 4 using recursion'] },
  { id: 'search', domain: 'cs', title: 'Binary search', said: ['make an array of 10 elements, 1 to 10', 'binary search for 7'] },
  { id: 'sort', domain: 'cs', title: 'Bubble sort', said: ['bubble sort 7 3 9 1 5'] },
  { id: 'graph', domain: 'cs', title: 'Shortest path (Dijkstra)', said: ['shortest path from A to F'] },
  { id: 'pythagoras', domain: 'maths', title: 'Pythagoras', said: ['right triangle with sides 3 and 4, show squares'] },
  { id: 'projectile', domain: 'physics', title: 'Projectile motion', said: ['throw a ball at 45 degrees at 20 metres per second'] },
  { id: 'atom', domain: 'chemistry', title: 'Atomic structure', said: ['show the structure of sodium'] },
];

/** A finished sample board for the hero, built by the real scene (no saved data needed). */
function useSample(): { scene: SceneId; step: Step | undefined } {
  return useMemo(() => {
    const def = getScene('code');
    const board = initialBoardState();
    if (!def) return { scene: 'code' as SceneId, step: undefined };
    const params = def.resolve ? def.resolve({ template: 'sum', from: 1, to: 4 }, board) : {};
    const steps = def.buildSteps(params, board) as Step[];
    // A step mid-loop: a check, a value changing, the counter in memory.
    const mid = steps.findIndex((s) => (s.data as { frame?: { check?: { sub: string } } }).frame?.check?.sub === '3 <= 4');
    return { scene: 'code' as SceneId, step: steps[mid + 1] ?? steps[Math.floor(steps.length / 2)] };
  }, []);
}

function ago(at: number): string {
  const min = Math.floor((Date.now() - at) / 60000);
  if (min < 1) return t('replays.justNow');
  if (min < 60) return t('replays.minAgo', { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t('replays.hAgo', { n: h });
  if (h < 48) return t('replays.yesterday');
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function ProjectCard({ p }: { p: ProjectMeta }) {
  const { open, rename, remove, peek } = useProjects.getState();
  // Read the preview again whenever the project was saved since.
  const stamp = p.updatedAt;
  const board = useMemo(() => {
    void stamp;
    return peek(p.id);
  }, [p.id, stamp, peek]);
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [draft, setDraft] = useState(p.title);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setMenu(false);
        setConfirm(false);
      }
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  const commit = () => {
    rename(p.id, draft.trim());
    setEditing(false);
  };

  return (
    <div className="project-card" ref={ref}>
      <button type="button" className="project-open" onClick={() => open(p.id)} aria-label={t('home.openProject', { title: p.title })}>
        <BoardThumb scene={board?.scene ?? null} step={board?.steps[board.stepIndex]} empty={t('home.emptyBoard')} />
      </button>
      <div className="project-info">
        {editing ? (
          <input
            className="project-rename"
            value={draft}
            autoFocus
            maxLength={60}
            aria-label={t('renameBoard')}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <button type="button" className="project-title" onClick={() => open(p.id)}>
            {p.title}
          </button>
        )}
        <p className="project-meta">
          {p.domain && <span className={`chip chip-${p.domain}`}>{t(`domain.${p.domain}`)}</span>}
          <span>{t('home.edited', { when: ago(p.updatedAt) })}</span>
          {p.count > 0 && <span>· {p.count === 1 ? t('home.animation1') : t('home.animations', { n: p.count })}</span>}
        </p>
      </div>
      <button type="button" className="icon-button project-more" aria-label={t('home.more', { title: p.title })} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
        <span aria-hidden="true">⋯</span>
      </button>
      {menu && (
        <div className="panel project-menu" role="menu">
          {confirm ? (
            <>
              <p className="project-confirm">{t('home.deleteConfirm')}</p>
              <button type="button" role="menuitem" className="menu-item danger" onClick={() => remove(p.id)}>
                {t('home.deleteYes')}
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => setConfirm(false)}>
                {t('home.cancel')}
              </button>
            </>
          ) : (
            <>
              <button type="button" role="menuitem" className="menu-item" onClick={() => open(p.id)}>
                {t('home.open')}
              </button>
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  setDraft(p.title);
                  setEditing(true);
                  setMenu(false);
                }}
              >
                {t('home.rename')}
              </button>
              <button type="button" role="menuitem" className="menu-item danger" onClick={() => setConfirm(true)}>
                {t('home.delete')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const DOMAIN_ICON: Record<Domain, string> = { cs: '</>', maths: '△', physics: '↗', chemistry: '⚛' };

/**
 * The home dashboard: start a new board, open a recent one, or start from an
 * example in any subject. Everything stays in this browser.
 */
export function Home({ resolvedTheme }: { resolvedTheme: 'light' | 'dark' }) {
  const projects = useProjects((s) => s.projects);
  const create = useProjects((s) => s.create);
  const ai = useBoard((s) => s.ai);
  const setTheme = useBoard((s) => s.setTheme);
  const sample = useSample();
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? projects : projects.slice(0, 7);

  const start = (q: QuickStart) => {
    create(q.title);
    runSaid(q.said);
  };

  const demo = () => {
    create(t('home.demoTitle'));
    void runDemo();
  };

  const aiText =
    ai.status === 'ready'
      ? t('home.aiOn', { model: ai.provider === 'ollama' ? `${ai.model ?? ''} · ${t('home.local')}` : (ai.model ?? '') })
      : ai.status === 'unknown'
        ? null
        : t('home.aiOff');

  return (
    <div className="home">
      <header className="home-top">
        <div className="home-brand">
          <LogoMark size={28} />
          <span className="home-name">{t('appName')}</span>
        </div>
        <div className="home-tools">
          {aiText && (
            <span className={`ai-chip ${ai.status === 'ready' ? 'is-on' : ''}`} title={ai.detail ?? undefined}>
              <span className="status-dot" aria-hidden="true" />
              {aiText}
            </span>
          )}
          <button type="button" className="icon-button" aria-label={resolvedTheme === 'light' ? t('theme.toDark') : t('theme.toLight')} onClick={() => setTheme(resolvedTheme === 'light' ? 'dark' : 'light')}>
            {resolvedTheme === 'light' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
          </button>
        </div>
      </header>

      <main className="home-main">
        <section className="hero">
          <div className="hero-copy">
            <p className="hero-eyebrow">{t('home.eyebrow')}</p>
            <h1 className="hero-title">{t('home.title')}</h1>
            <p className="hero-sub">{t('home.sub')}</p>
            <div className="hero-actions">
              <button type="button" className="btn btn-primary" onClick={() => create()}>
                <PlusIcon size={18} />
                {t('home.new')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={demo}>
                <DemoIcon size={18} />
                {t('home.demo')}
              </button>
            </div>
            <p className="hero-hint">
              <MicIcon size={14} /> {t('home.hint')}
            </p>
          </div>
          <div className="hero-preview" aria-hidden="true">
            <div className="hero-window">
              <div className="hero-window-bar">
                <span />
                <span />
                <span />
                <p>“sum of 1 to 4 using a for loop”</p>
              </div>
              <BoardThumb scene={sample.scene} step={sample.step} />
            </div>
          </div>
        </section>

        <section className="home-section" aria-labelledby="examples-title">
          <div className="section-head">
            <h2 id="examples-title">{t('home.examples')}</h2>
            <p>{t('home.examplesSub')}</p>
          </div>
          <div className="example-grid">
            {QUICK_STARTS.map((q) => (
              <button key={q.id} type="button" className={`example-card ex-${q.domain}`} onClick={() => start(q)}>
                <span className="example-icon" aria-hidden="true">
                  {DOMAIN_ICON[q.domain]}
                </span>
                <span className={`chip chip-${q.domain}`}>{t(`domain.${q.domain}`)}</span>
                <span className="example-title">{q.title}</span>
                <span className="example-said">“{q.said[q.said.length - 1]}”</span>
              </button>
            ))}
          </div>
        </section>

        <section className="home-section" aria-labelledby="projects-title">
          <div className="section-head">
            <h2 id="projects-title">{t('home.projects')}</h2>
            {projects.length > 7 && (
              <button type="button" className="text-button" onClick={() => setShowAll((v) => !v)}>
                {showAll ? t('home.showLess') : t('home.showAll', { n: projects.length })}
              </button>
            )}
          </div>
          <div className="project-grid">
            <button type="button" className="project-new" onClick={() => create()}>
              <PlusIcon size={26} />
              <span>{t('home.new')}</span>
              <small>{t('home.newSub')}</small>
            </button>
            {shown.map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
          </div>
          {projects.length === 0 && <p className="home-empty">{t('home.noProjects')}</p>}
        </section>
      </main>

      <footer className="home-foot">
        <span>{t('home.foot1')}</span>
        <span>{t('home.foot2')}</span>
        <span>{t('home.foot3')}</span>
      </footer>
    </div>
  );
}

