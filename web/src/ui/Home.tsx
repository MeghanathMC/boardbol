import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { t } from '../core/messages';
import type { Domain } from '../core/types';
import { runDemo } from '../demo/runDemo';
import { useBoard } from '../store/board';
import { load, save } from '../store/persist';
import { pipeline, runSaid } from '../store/pipeline';
import { useProjects, type ProjectMeta } from '../store/projects';
import { BoardThumb } from './BoardThumb';
import {
  ArrowUpIcon,
  BellIcon,
  BookIcon,
  ClassIcon,
  ClearIcon,
  CloseIcon,
  CodeIcon,
  DemoIcon,
  FolderIcon,
  GridIcon,
  ListIcon,
  LogoMark,
  MoonIcon,
  PlusIcon,
  ReplaysIcon,
  SearchIcon,
  SparkIcon,
  StarIcon,
  SunIcon,
  UsersIcon,
} from './icons';
import { previewOf } from './preview';

type Section = 'recents' | 'all' | 'starred' | 'examples' | 'shared' | 'classes' | 'trash';
type Filter = 'all' | Domain;

interface Example {
  id: string;
  domain: Domain;
  title: string;
  said: string[];
}

const EXAMPLES: Example[] = [
  { id: 'loop', domain: 'cs', title: 'For loop in memory', said: ['sum of 1 to 5 using a for loop'] },
  { id: 'recursion', domain: 'cs', title: 'Recursion and the call stack', said: ['factorial of 4 using recursion'] },
  { id: 'search', domain: 'cs', title: 'Binary search', said: ['make an array of 10 elements, 1 to 10', 'binary search for 7'] },
  { id: 'sort', domain: 'cs', title: 'Bubble sort', said: ['bubble sort 7 3 9 1 5'] },
  { id: 'graph', domain: 'cs', title: 'Shortest path (Dijkstra)', said: ['shortest path from A to F'] },
  { id: 'pythagoras', domain: 'maths', title: 'Pythagoras', said: ['right triangle with sides 3 and 4, show squares'] },
  { id: 'projectile', domain: 'physics', title: 'Projectile motion', said: ['throw a ball at 45 degrees at 20 metres per second'] },
  { id: 'atom', domain: 'chemistry', title: 'Atomic structure', said: ['show the structure of sodium'] },
];

/** Each one works with the built-in phrases alone. */
const SUGGESTIONS = ['factorial of 4 using recursion', 'shortest path from A to F', 'bubble sort 7 3 9 1 5', 'sodium ka structure dikhao'];

const PROMPT_KEY = 'boardbol.promptHidden';
const VIEW_KEY = 'boardbol.view';

function ago(at: number): string {
  const min = Math.floor((Date.now() - at) / 60000);
  if (min < 1) return t('replays.justNow');
  if (min < 60) return t('replays.minAgo', { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t('replays.hAgo', { n: h });
  if (h < 48) return t('replays.yesterday');
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open, close]);
  return ref;
}

/** Open / star / rename / delete for a board (shared by the grid and the list). */
function ProjectMenu({ p, onRename }: { p: ProjectMeta; onRename(): void }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ref = useOutside(open, () => {
    setOpen(false);
    setConfirm(false);
  });
  const { open: openProject, remove, toggleStar } = useProjects.getState();
  return (
    <div className="ws-menu-wrap" ref={ref}>
      <button type="button" className="ws-icon-btn" aria-label={t('home.more', { title: p.title })} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span aria-hidden="true">⋯</span>
      </button>
      {open && (
        <div className="ws-menu" role="menu">
          {confirm ? (
            <>
              <p className="ws-confirm">{t('home.deleteConfirm')}</p>
              <button type="button" role="menuitem" className="ws-menu-item danger" onClick={() => remove(p.id)}>
                {t('home.deleteYes')}
              </button>
              <button type="button" role="menuitem" className="ws-menu-item" onClick={() => setConfirm(false)}>
                {t('home.cancel')}
              </button>
            </>
          ) : (
            <>
              <button type="button" role="menuitem" className="ws-menu-item" onClick={() => openProject(p.id)}>
                {t('home.open')}
              </button>
              <button
                type="button"
                role="menuitem"
                className="ws-menu-item"
                onClick={() => {
                  toggleStar(p.id);
                  setOpen(false);
                }}
              >
                {p.starred ? t('ws.unstar') : t('ws.star')}
              </button>
              <button
                type="button"
                role="menuitem"
                className="ws-menu-item"
                onClick={() => {
                  setOpen(false);
                  onRename();
                }}
              >
                {t('home.rename')}
              </button>
              <button type="button" role="menuitem" className="ws-menu-item danger" onClick={() => setConfirm(true)}>
                {t('home.delete')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Title({ p, editing, done }: { p: ProjectMeta; editing: boolean; done(): void }) {
  const [draft, setDraft] = useState(p.title);
  const { open, rename } = useProjects.getState();
  if (!editing)
    return (
      <button type="button" className="ws-card-title" onClick={() => open(p.id)}>
        {p.title}
      </button>
    );
  const commit = () => {
    rename(p.id, draft.trim());
    done();
  };
  return (
    <input
      className="ws-rename"
      value={draft}
      autoFocus
      maxLength={60}
      aria-label={t('renameBoard')}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') done();
      }}
    />
  );
}

function usePreview(p: ProjectMeta) {
  const peek = useProjects.getState().peek;
  // Read the preview again whenever the project was saved since.
  const stamp = p.updatedAt;
  return useMemo(() => {
    void stamp;
    return peek(p.id);
  }, [p.id, stamp, peek]);
}

function KindMark({ domain }: { domain: Domain | null }) {
  return (
    <span className={`ws-kind kind-${domain ?? 'none'}`} aria-hidden="true">
      <LogoMark size={15} />
    </span>
  );
}

function ProjectCard({ p }: { p: ProjectMeta }) {
  const board = usePreview(p);
  const [editing, setEditing] = useState(false);
  const { open, toggleStar } = useProjects.getState();
  return (
    <article className="ws-card">
      <button type="button" className="ws-card-thumb" onClick={() => open(p.id)} aria-label={t('home.openProject', { title: p.title })}>
        <BoardThumb scene={board?.scene ?? null} step={board?.steps[board.stepIndex]} empty={t('home.emptyBoard')} />
      </button>
      <button type="button" className={`ws-star ${p.starred ? 'is-on' : ''}`} aria-label={p.starred ? t('ws.unstar') : t('ws.star')} aria-pressed={!!p.starred} onClick={() => toggleStar(p.id)}>
        <StarIcon size={16} filled={p.starred} />
      </button>
      <div className="ws-card-foot">
        <KindMark domain={p.domain} />
        <div className="ws-card-text">
          <Title p={p} editing={editing} done={() => setEditing(false)} />
          <p className="ws-card-meta">
            {t('home.edited', { when: ago(p.updatedAt) })}
            {p.count > 0 && ` · ${p.count === 1 ? t('home.animation1') : t('home.animations', { n: p.count })}`}
          </p>
        </div>
        <ProjectMenu p={p} onRename={() => setEditing(true)} />
      </div>
    </article>
  );
}

function ProjectRow({ p }: { p: ProjectMeta }) {
  const board = usePreview(p);
  const [editing, setEditing] = useState(false);
  const { open, toggleStar } = useProjects.getState();
  return (
    <div className="ws-row" role="row">
      <button type="button" className="ws-row-thumb" onClick={() => open(p.id)} aria-label={t('home.openProject', { title: p.title })}>
        <BoardThumb scene={board?.scene ?? null} step={board?.steps[board.stepIndex]} empty="" />
      </button>
      <div className="ws-row-title" role="cell">
        <Title p={p} editing={editing} done={() => setEditing(false)} />
      </div>
      <div role="cell">{p.domain ? <span className={`chip chip-${p.domain}`}>{t(`domain.${p.domain}`)}</span> : <span className="ws-muted">—</span>}</div>
      <div role="cell" className="ws-muted">
        {p.count}
      </div>
      <div role="cell" className="ws-muted">
        {ago(p.updatedAt)}
      </div>
      <div role="cell" className="ws-row-actions">
        <button type="button" className={`ws-icon-btn ${p.starred ? 'is-star' : ''}`} aria-label={p.starred ? t('ws.unstar') : t('ws.star')} aria-pressed={!!p.starred} onClick={() => toggleStar(p.id)}>
          <StarIcon size={16} filled={p.starred} />
        </button>
        <ProjectMenu p={p} onRename={() => setEditing(true)} />
      </div>
    </div>
  );
}

function ExampleCard({ e }: { e: Example }) {
  const key = e.said.join('\n');
  const thumb = useMemo(() => {
    const pv = previewOf(key.split('\n'));
    return pv ? { scene: pv.scene, step: pv.steps[pv.steps.length - 1] } : null;
  }, [key]);
  const start = () => {
    useProjects.getState().create(e.title);
    runSaid(e.said);
  };
  return (
    <article className="ws-card ws-example">
      <button type="button" className="ws-card-thumb" onClick={start} aria-label={t('ws.useExample', { title: e.title })}>
        {thumb && <BoardThumb scene={thumb.scene} step={thumb.step} />}
      </button>
      <div className="ws-card-foot">
        <KindMark domain={e.domain} />
        <div className="ws-card-text">
          <button type="button" className="ws-card-title" onClick={start}>
            {e.title}
          </button>
          <p className="ws-card-meta">“{e.said[e.said.length - 1]}”</p>
        </div>
      </div>
    </article>
  );
}

function NavItem({ icon, label, active, soon, onClick, count }: { icon: ReactNode; label: string; active?: boolean; soon?: boolean; onClick?(): void; count?: number }) {
  return (
    <button type="button" className={`ws-nav-item ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClick}>
      <span className="ws-nav-icon">{icon}</span>
      <span className="ws-nav-label">{label}</span>
      {soon && <span className="ws-soon">{t('ws.soon')}</span>}
      {count !== undefined && count > 0 && <span className="ws-count">{count}</span>}
    </button>
  );
}

function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="ws-empty">
      <div className="ws-empty-art" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}

/**
 * The teacher's workspace: every board they made, starred boards, examples to
 * start from, and a box to describe a concept and have it drawn. Shared
 * boards, classes and trash are placeholders for later phases.
 */
export function Home({ resolvedTheme }: { resolvedTheme: 'light' | 'dark' }) {
  const projects = useProjects((s) => s.projects);
  const { create, open, showLanding } = useProjects.getState();
  const setTheme = useBoard((s) => s.setTheme);
  const [section, setSection] = useState<Section>(() => (useProjects.getState().projects.length ? 'recents' : 'examples'));
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<'grid' | 'list'>(() => load(VIEW_KEY, 'grid' as 'grid' | 'list', (v): v is 'grid' | 'list' => v === 'grid' || v === 'list'));
  const [promptHidden, setPromptHidden] = useState(() => load(PROMPT_KEY, false, (v): v is boolean => typeof v === 'boolean'));
  const [prompt, setPrompt] = useState('');
  const [starredOpen, setStarredOpen] = useState(true);

  const starred = useMemo(() => projects.filter((p) => p.starred), [projects]);
  const shown = useMemo(() => {
    let list = section === 'starred' ? starred : projects;
    if (section === 'all') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (filter !== 'all') list = list.filter((p) => p.domain === filter);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((p) => p.title.toLowerCase().includes(q) || p.label.toLowerCase().includes(q));
    return list;
  }, [projects, starred, section, filter, query]);
  const examples = filter === 'all' ? EXAMPLES : EXAMPLES.filter((e) => e.domain === filter);

  const setViewSaved = (v: 'grid' | 'list') => {
    setView(v);
    save(VIEW_KEY, v);
  };

  /** Draw what was typed on a new board: the built-in phrases first, the AI for free phrasing. */
  const draw = (text: string) => {
    const said = text.trim();
    if (!said) return;
    create(said.length > 40 ? `${said.slice(0, 38)}…` : said.charAt(0).toUpperCase() + said.slice(1));
    void pipeline.handleUtterance([{ transcript: said, confidence: 1 }]);
  };

  const codeBoard = () => {
    create(t('ws.codeBoard'));
    useBoard.getState().toggleCodeEditor(true);
  };

  const demo = () => {
    create(t('home.demoTitle'));
    void runDemo();
  };

  const heading: Record<Section, string> = {
    recents: t('ws.recents'),
    all: t('ws.all'),
    starred: t('ws.starred'),
    examples: t('ws.examples'),
    shared: t('ws.shared'),
    classes: t('ws.classes'),
    trash: t('ws.trash'),
  };
  const listing = section === 'recents' || section === 'all' || section === 'starred';

  return (
    <div className="ws">
      <aside className="ws-side" aria-label={t('ws.sidebar')}>
        <div className="ws-account">
          <button type="button" className="ws-brand" onClick={() => showLanding()} aria-label={t('home.toLanding')}>
            <LogoMark size={26} />
          </button>
          <div className="ws-account-text">
            <span className="ws-account-name">{t('ws.workspace')}</span>
            <span className="ws-account-sub">{t('ws.personal')}</span>
          </div>
          <span className="ws-plan-chip">{t('ws.free')}</span>
          <button type="button" className="ws-icon-btn" aria-label={t('ws.notifications')} title={t('ws.soon')}>
            <BellIcon size={17} />
          </button>
        </div>

        <label className="ws-search">
          <SearchIcon size={16} />
          <input
            value={query}
            placeholder={t('ws.search')}
            aria-label={t('ws.search')}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!listing) setSection('recents');
            }}
          />
          {query && (
            <button type="button" className="ws-search-clear" aria-label={t('ws.clearSearch')} onClick={() => setQuery('')}>
              <CloseIcon size={14} />
            </button>
          )}
        </label>

        <nav className="ws-nav" aria-label={t('ws.sidebar')}>
          <NavItem icon={<ReplaysIcon size={18} />} label={t('ws.recents')} active={section === 'recents'} onClick={() => setSection('recents')} />
          <NavItem icon={<FolderIcon size={18} />} label={t('ws.all')} active={section === 'all'} onClick={() => setSection('all')} count={projects.length} />
          <NavItem icon={<BookIcon size={18} />} label={t('ws.examples')} active={section === 'examples'} onClick={() => setSection('examples')} />
          <NavItem icon={<UsersIcon size={18} />} label={t('ws.shared')} active={section === 'shared'} soon onClick={() => setSection('shared')} />
          <NavItem icon={<ClassIcon size={18} />} label={t('ws.classes')} active={section === 'classes'} soon onClick={() => setSection('classes')} />
          <NavItem icon={<ClearIcon size={18} />} label={t('ws.trash')} active={section === 'trash'} soon onClick={() => setSection('trash')} />
        </nav>

        <button type="button" className="ws-plan" onClick={() => showLanding()}>
          <span>
            <strong>{t('ws.planTitle')}</strong>
            <small>{t('ws.planSub')}</small>
          </span>
          <span aria-hidden="true" className="ws-plan-arrow">
            ›
          </span>
        </button>

        <div className="ws-starred">
          <button type="button" className="ws-starred-head" aria-expanded={starredOpen} onClick={() => setStarredOpen((o) => !o)}>
            <span className={`ws-caret ${starredOpen ? 'is-open' : ''}`} aria-hidden="true">
              ›
            </span>
            {t('ws.starred')}
          </button>
          {starredOpen &&
            (starred.length ? (
              starred.map((p) => (
                <button key={p.id} type="button" className="ws-starred-item" onClick={() => open(p.id)}>
                  <StarIcon size={14} filled />
                  <span>{p.title}</span>
                </button>
              ))
            ) : (
              <p className="ws-starred-empty">{t('ws.starHint')}</p>
            ))}
        </div>

        <div className="ws-side-foot">
          <button type="button" className="ws-upgrade" onClick={() => showLanding()}>
            <ArrowUpIcon size={16} />
            {t('ws.upgrade')}
          </button>
        </div>
      </aside>

      <main className="ws-main">
        <header className="ws-top">
          <h1 className="ws-title">{heading[section]}</h1>
          <div className="ws-create">
            <button type="button" className="ws-pill ws-pill-primary" onClick={() => create()}>
              <PlusIcon size={16} />
              {t('ws.newBoard')}
            </button>
            <button type="button" className="ws-pill" onClick={codeBoard}>
              <CodeIcon size={16} />
              {t('ws.codeBoard')}
            </button>
            <button type="button" className="ws-pill" onClick={() => setSection('examples')}>
              <BookIcon size={16} />
              {t('ws.fromExample')}
            </button>
            <button type="button" className="ws-pill" onClick={demo}>
              <DemoIcon size={16} />
              {t('ws.demo')}
            </button>
            <button type="button" className="ws-icon-btn ws-theme" aria-label={resolvedTheme === 'light' ? t('theme.toDark') : t('theme.toLight')} onClick={() => setTheme(resolvedTheme === 'light' ? 'dark' : 'light')}>
              {resolvedTheme === 'light' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
            </button>
          </div>
        </header>

        <div className="ws-content">
          {!promptHidden && (
            <section className="ws-prompt" aria-labelledby="prompt-title">
              <div className="ws-prompt-head">
                <h2 id="prompt-title">
                  {t('ws.promptTitle')} <em>{t('ws.promptTitleEm')}</em>
                </h2>
                <button
                  type="button"
                  className="ws-icon-btn"
                  aria-label={t('ws.hidePrompt')}
                  onClick={() => {
                    setPromptHidden(true);
                    save(PROMPT_KEY, true);
                  }}
                >
                  <CloseIcon size={16} />
                </button>
              </div>
              <form
                className="ws-prompt-box"
                onSubmit={(e) => {
                  e.preventDefault();
                  draw(prompt);
                }}
              >
                <SparkIcon size={20} />
                <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t('ws.promptPlaceholder')} aria-label={t('ws.promptTitle')} />
                <button type="submit" className="ws-pill ws-pill-primary" disabled={!prompt.trim()}>
                  {t('ws.drawIt')}
                  <ArrowUpIcon size={15} />
                </button>
              </form>
              <div className="ws-suggest">
                <span className="ws-suggest-label">{t('emptyTry')}</span>
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="ws-suggest-chip" onClick={() => draw(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="ws-bar">
            <div className="ws-tabs" role="tablist" aria-label={t('ws.sidebar')}>
              {(['recents', 'starred', 'examples'] as const).map((s) => (
                <button key={s} type="button" role="tab" aria-selected={section === s} className={`ws-tab ${section === s ? 'is-on' : ''}`} onClick={() => setSection(s)}>
                  {s === 'recents' ? t('ws.recentlyViewed') : heading[s]}
                </button>
              ))}
            </div>
            <div className="ws-bar-right">
              <select className="ws-select" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label={t('ws.subject')}>
                <option value="all">{t('ws.allSubjects')}</option>
                {(['cs', 'maths', 'physics', 'chemistry'] as const).map((d) => (
                  <option key={d} value={d}>
                    {t(`domain.${d}`)}
                  </option>
                ))}
              </select>
              {listing && (
                <div className="ws-viewtoggle" role="group" aria-label={t('ws.layout')}>
                  <button type="button" className={view === 'grid' ? 'is-on' : ''} aria-pressed={view === 'grid'} aria-label={t('ws.grid')} onClick={() => setViewSaved('grid')}>
                    <GridIcon size={16} />
                  </button>
                  <button type="button" className={view === 'list' ? 'is-on' : ''} aria-pressed={view === 'list'} aria-label={t('ws.list')} onClick={() => setViewSaved('list')}>
                    <ListIcon size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {listing &&
            (shown.length === 0 ? (
              query || filter !== 'all' ? (
                <Empty title={t('ws.noMatch')} body={t('ws.noMatchBody')} />
              ) : section === 'starred' ? (
                <Empty title={t('ws.noStarred')} body={t('ws.starHint')} />
              ) : (
                <Empty
                  title={t('ws.noBoards')}
                  body={t('home.noProjects')}
                  action={
                    <button type="button" className="ws-pill ws-pill-primary" onClick={() => create()}>
                      <PlusIcon size={16} />
                      {t('ws.newBoard')}
                    </button>
                  }
                />
              )
            ) : view === 'grid' ? (
              <div className="ws-grid">
                {section !== 'starred' && !query && filter === 'all' && (
                  <button type="button" className="ws-new" onClick={() => create()}>
                    <span className="ws-new-plus">
                      <PlusIcon size={22} />
                    </span>
                    <strong>{t('ws.newBoard')}</strong>
                    <small>{t('home.newSub')}</small>
                  </button>
                )}
                {shown.map((p) => (
                  <ProjectCard key={p.id} p={p} />
                ))}
              </div>
            ) : (
              <div className="ws-list" role="table" aria-label={heading[section]}>
                <div className="ws-row ws-row-head" role="row">
                  <span />
                  <span role="columnheader">{t('ws.colName')}</span>
                  <span role="columnheader">{t('ws.colSubject')}</span>
                  <span role="columnheader">{t('ws.colAnimations')}</span>
                  <span role="columnheader">{t('ws.colEdited')}</span>
                  <span />
                </div>
                {shown.map((p) => (
                  <ProjectRow key={p.id} p={p} />
                ))}
              </div>
            ))}

          {section === 'examples' && (
            <div className="ws-grid">
              {examples.map((e) => (
                <ExampleCard key={e.id} e={e} />
              ))}
            </div>
          )}

          {section === 'shared' && <Empty title={t('ws.sharedTitle')} body={t('ws.sharedBody')} />}
          {section === 'classes' && <Empty title={t('ws.classesTitle')} body={t('ws.classesBody')} />}
          {section === 'trash' && <Empty title={t('ws.trashTitle')} body={t('ws.trashBody')} />}
        </div>
      </main>
    </div>
  );
}
