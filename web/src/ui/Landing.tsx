import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Domain } from '../core/types';
import { runDemo } from '../demo/runDemo';
import { getScene } from '../scenes/registry';
import { STAGE_H, STAGE_W } from '../scenes/shared/stage';
import { useBoard } from '../store/board';
import { runSaid } from '../store/pipeline';
import { useProjects } from '../store/projects';
import { themeVars } from '../theme/useTheme';
import { BoardThumb } from './BoardThumb';
import { Faq } from './Faq';
import { LogoMark, MicIcon, MoonIcon, SunIcon } from './icons';
import { previewOf, type Preview } from './preview';
import classroom1200 from '../assets/classroom-1200.jpg';
import classroom2400 from '../assets/classroom-2400.jpg';

/** Each line is something BoardBol really understands, with the built-in rules alone. */
const LIVE = [
  { said: '1 se 5 tak ka sum for loop se dikhao', lang: 'Hinglish', topic: 'For loop, in memory' },
  { said: 'A se F tak shortest path', lang: 'Hinglish', topic: 'Dijkstra’s shortest path' },
  { said: 'throw a ball at 45 degrees at 20 metres per second', lang: 'English', topic: 'Projectile motion' },
  { said: 'sodium ka structure dikhao', lang: 'Hinglish', topic: 'Bohr model of sodium' },
];

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The hero: a sentence is "spoken", then the real board draws it, one scene after another. */
function LiveBoard() {
  const previews = useMemo(() => LIVE.map((l) => previewOf([l.said])), []);
  const [k, setK] = useState(0);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState(0);
  const still = reducedMotion();
  const p = previews[k];
  const line = LIVE[k] as (typeof LIVE)[number];

  useEffect(() => {
    if (still || !p) return;
    let timer: number;
    if (typed < line.said.length) {
      timer = window.setTimeout(() => setTyped((n) => n + 1), 32);
    } else if (i < p.steps.length - 1) {
      const hold = (p.steps[i]?.holdMs ?? 1500) / 2;
      timer = window.setTimeout(() => setI((n) => n + 1), Math.max(420, hold));
    } else {
      timer = window.setTimeout(() => {
        setK((n) => (n + 1) % LIVE.length);
        setI(0);
        setTyped(0);
      }, 2400);
    }
    return () => window.clearTimeout(timer);
  }, [typed, i, k, p, line.said.length, still]);

  if (!p) return null;
  const def = getScene(p.scene);
  const step = still ? p.steps[p.steps.length - 1] : p.steps[i];
  const drawing = still || typed >= line.said.length;

  return (
    <div className="live">
      <div className="live-bubble">
        <span className="live-mic" aria-hidden="true">
          <MicIcon size={16} />
        </span>
        <span className="live-said">
          “{still ? line.said : line.said.slice(0, typed)}
          {!drawing && <span className="live-caret" />}”
        </span>
        <span className="live-lang">{line.lang}</span>
      </div>
      <div className="live-board">
        <div className="live-bar">
          <span />
          <span />
          <span />
          <p>{line.topic}</p>
        </div>
        <div className="live-stage">
          {def && step && drawing && (
            <svg viewBox={`-20 -10 ${STAGE_W + 40} ${STAGE_H + 20}`} preserveAspectRatio="xMidYMid meet" aria-label={`BoardBol drawing: ${line.topic}`} role="img">
              <def.Renderer key={k} step={step} theme={themeVars} animate={!still} speed={2} />
            </svg>
          )}
          {!drawing && <div className="live-listening">Listening…</div>}
        </div>
      </div>
      <div className="live-dots" aria-hidden="true">
        {LIVE.map((_, n) => (
          <span key={n} className={n === k ? 'is-on' : ''} />
        ))}
      </div>
    </div>
  );
}

function Section({ id, eyebrow, title, sub, children, tone }: { id: string; eyebrow?: string; title: ReactNode; sub?: ReactNode; children: ReactNode; tone?: 'dark' | 'soft' }) {
  return (
    <section id={id} className={`l-section ${tone ? `l-${tone}` : ''}`}>
      <div className="l-wrap">
        <div className="l-head">
          {eyebrow && <p className="l-eyebrow">{eyebrow}</p>}
          <h2 className="l-title">{title}</h2>
          {sub && <p className="l-sub">{sub}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

function useThumb(said: string[], pick: 'last' | number = 'last') {
  // Keyed by the text, so the preview is built once, not on every render.
  const key = said.join('\n');
  return useMemo(() => {
    const p: Preview | null = previewOf(key.split('\n'));
    if (!p) return null;
    const idx = pick === 'last' ? p.steps.length - 1 : Math.min(p.steps.length - 1, pick);
    return { scene: p.scene, step: p.steps[idx] };
  }, [key, pick]);
}

const SUBJECTS: { domain: Domain; title: string; topics: string; said: string[]; pick?: number }[] = [
  { domain: 'cs', title: 'Computer science', topics: 'Arrays, sorting, graphs, loops and recursion', said: ['shortest path from A to F'] },
  { domain: 'maths', title: 'Maths', topics: 'Pythagoras, with the squares on each side', said: ['right triangle with sides 3 and 4, show squares'] },
  { domain: 'physics', title: 'Physics', topics: 'Projectiles: flight, height and range', said: ['throw a ball at 60 degrees at 18 metres per second'] },
  { domain: 'chemistry', title: 'Chemistry', topics: 'Atoms: shells for the first 20 elements', said: ['show the structure of chlorine'] },
];

function SubjectCard({ s }: { s: (typeof SUBJECTS)[number] }) {
  const thumb = useThumb(s.said, s.pick ?? 'last');
  return (
    <article className={`subject sub-${s.domain}`}>
      <div className="subject-thumb">{thumb && <BoardThumb scene={thumb.scene} step={thumb.step} />}</div>
      <div className="subject-text">
        <h3>{s.title}</h3>
        <p>{s.topics}</p>
      </div>
    </article>
  );
}

const PHRASES = [
  { said: '12 ko search karo', means: 'Binary search finds 12, step by step', lang: 'Hinglish' },
  { said: 'sodium ka structure dikhao', means: 'The Bohr model of sodium', lang: 'Hinglish' },
  { said: 'Throw a ball at 45 degrees', means: 'A projectile with its height and range', lang: 'English' },
];

const TAGLINE = ['Students stop memorising.', 'They watch every step, and remember it.'];

/**
 * The tagline, lit word by word as it scrolls past a line across the middle
 * of the screen. Each word stays lit once reached.
 */
function TaglineReveal() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const words = ref.current?.querySelectorAll<HTMLElement>('.tl-word');
    if (!words || reducedMotion() || typeof IntersectionObserver === 'undefined') {
      words?.forEach((w) => w.classList.add('is-lit'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-lit');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -45% 0px' },
    );
    words.forEach((w) => io.observe(w));
    return () => io.disconnect();
  }, []);
  return (
    <section className="l-tagline" aria-label={TAGLINE.join(' ')}>
      <div className="l-wrap">
        <h2 ref={ref} aria-hidden="true">
          {TAGLINE.map((line, n) => (
            <span key={n} className="tl-line">
              {line.split(' ').map((w, m) => (
                <span key={m} className="tl-word">
                  {w}{' '}
                </span>
              ))}
            </span>
          ))}
        </h2>
      </div>
    </section>
  );
}

/** Sections rise and fade in once as they enter the screen. */
function useScrollReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const items = el.querySelectorAll<HTMLElement>('.l-section, .l-final');
    el.classList.add('reveal-on');
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
    );
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, [root]);
}

const NEXT_LANGUAGES = ['हिन्दी', 'தமிழ்', 'తెలుగు', 'বাংলা', 'मराठी', 'ಕನ್ನಡ', 'ગુજરાતી', 'മലയാളം'];

function Pricing({ onStart }: { onStart(): void }) {
  return (
    <>
      <div className="plans">
        <article className="plan">
          <h3>Free</h3>
          <p className="plan-for">Try it in your next class</p>
          <p className="price">
            <span className="amount">₹0</span>
          </p>
          <button type="button" className="l-btn l-btn-ghost" onClick={onStart}>
            Start teaching
          </button>
          <ul>
            <li>3 boards</li>
            <li>English only</li>
            <li>Core voice commands</li>
            <li>Limited runs a day</li>
            <li>Replay history for 7 days</li>
          </ul>
        </article>
        <article className="plan plan-pro">
          <p className="plan-badge">Coming soon</p>
          <h3>Pro</h3>
          <p className="plan-for">For teachers and trainers</p>
          <p className="price">
            <span className="amount">₹1,499</span>
            <span className="per">/ month</span>
          </p>
          <p className="price-note">Free for 14 days</p>
          <button type="button" className="l-btn l-btn-primary" disabled>
            Launching soon
          </button>
          <ul>
            <li>Unlimited boards</li>
            <li>Hindi, Hinglish and new Indian languages first</li>
            <li>Talk naturally, with follow up questions</li>
            <li>Indian speech recognition and voice</li>
            <li>Run your own C, Java or Python code</li>
            <li>Replay links for students, on every device</li>
          </ul>
        </article>
        <article className="plan">
          <h3>Institutes</h3>
          <p className="plan-for">For regulated, high-volume operations</p>
          <p className="price">
            <span className="amount">Custom</span>
          </p>
          <a className="l-btn l-btn-ghost" href="tel:+919663126659">
            Talk to sales
          </a>
          <ul>
            <li>Pro for every trainer</li>
            <li>Your institute’s logo on the board</li>
            <li>Students replay lessons at home</li>
            <li>Usage reports for the institute</li>
            <li>Onboarding and trainer training</li>
          </ul>
        </article>
      </div>
      <p className="plans-note">
        <strong>Students of government schools and colleges:</strong> Pro is free. Upload your student ID card to verify.
      </p>
    </>
  );
}


/** The public front page: what BoardBol is, why it matters, and a way in with no sign-up. */
export function Landing({ resolvedTheme }: { resolvedTheme: 'light' | 'dark' }) {
  const { showApp, create } = useProjects.getState();
  const setTheme = useBoard((s) => s.setTheme);
  const codeThumb = useThumb(['factorial of 4 using recursion'], 11);
  const topRef = useRef<HTMLDivElement>(null);
  useScrollReveal(topRef);

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  const start = () => showApp();
  const demo = () => {
    create('Demo tour');
    void runDemo();
  };
  const tryExample = (said: string, title: string) => {
    create(title);
    runSaid([said]);
  };

  return (
    <div className="landing" ref={topRef}>
      <header className="l-nav">
        <div className="l-wrap l-nav-row">
          <button type="button" className="l-brand" onClick={() => topRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>
            <LogoMark size={26} />
            <span>BoardBol</span>
          </button>
          <nav className="l-links" aria-label="Sections">
            <button type="button" onClick={() => go('problem')}>Why</button>
            <button type="button" onClick={() => go('how')}>How it works</button>
            <button type="button" onClick={() => go('subjects')}>Subjects</button>
            <button type="button" onClick={() => go('pricing')}>Pricing</button>
            <button type="button" onClick={() => go('faq')}>FAQ</button>
          </nav>
          <div className="l-nav-actions">
            <button type="button" className="icon-button" aria-label={resolvedTheme === 'light' ? 'Dark theme' : 'Light theme'} onClick={() => setTheme(resolvedTheme === 'light' ? 'dark' : 'light')}>
              {resolvedTheme === 'light' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
            </button>
            <button type="button" className="l-btn l-btn-primary l-btn-sm" onClick={start}>
              Open BoardBol
            </button>
          </div>
        </div>
      </header>

      <section className="l-hero">
        <div className="l-wrap l-hero-grid">
          <div className="l-hero-copy">
            <p className="l-pill">
              <span className="tricolour" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              India’s voice-first teaching board
            </p>
            <h1>
              Teach in your language.
              <br />
              Watch it <em className="l-grad">come alive.</em>
            </h1>
            <p className="l-lead">Say the concept in English or Hinglish. BoardBol draws it on the classroom screen, step by step, while you teach.</p>
            <div className="l-cta">
              <button type="button" className="l-btn l-btn-arrow l-btn-primary" onClick={start}>
                Start teaching, free
              </button>
              <button type="button" className="l-btn l-btn-ghost" onClick={demo}>
                Watch the demo
              </button>
            </div>
            <p className="l-trust">
              <span>No account needed</span>
              <span>Runs in your browser</span>
              <span>629 automated tests</span>
            </p>
          </div>
          <LiveBoard />
        </div>
      </section>

      <div className="l-marquee" aria-label={`Next languages: ${NEXT_LANGUAGES.join(', ')}`}>
        <span className="l-marquee-label">Next</span>
        <div className="l-marquee-view" aria-hidden="true">
          <div className="l-marquee-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="l-marquee-set">
                {NEXT_LANGUAGES.map((l) => (
                  <span key={l} className="l-marquee-item">
                    {l}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <section id="problem" className="l-section" aria-labelledby="problem-title">
        <div className="l-wrap">
          <div className="l-head l-head-center">
            <p className="l-eyebrow">Why BoardBol</p>
            <h2 id="problem-title" className="l-title">
              Chalk can’t move. <em>Concepts do.</em>
            </h2>
            <p className="l-sub">A loop, a recursive call or a ball in flight is something moving. On a still board it gets memorised, not understood.</p>
          </div>
          <ul className="l-problems">
            <li>Students learn by heart, and a new question breaks it</li>
            <li>Videos are made before class and can’t take a doubt</li>
            <li>Tools expect exact English, not how India teaches</li>
          </ul>
          <figure className="l-scene-figure">
            <img
              src={classroom1200}
              srcSet={`${classroom1200} 1200w, ${classroom2400} 2400w`}
              sizes="(max-width: 1180px) 100vw, 1124px"
              width={2400}
              height={1500}
              loading="lazy"
              decoding="async"
              alt="A teacher says “12 ko search karo”. The projected BoardBol board runs a binary search and finds 12 at index 2, with the caption “12 mila, index 2 par”, while students watch from their desks."
            />
            <figcaption>The teacher says “12 ko search karo”. The whole class watches the search find 12.</figcaption>
          </figure>
        </div>
      </section>

      <Section id="how" eyebrow="How it works" title={<>Say it. <em>The board keeps up.</em></>} tone="soft">
        <ol className="l-steps">
          <li>
            <span className="l-step-n">1</span>
            <h3>Speak naturally</h3>
            <p>Press Space and talk the way you teach.</p>
            <p className="l-quote">“1 se 5 tak for loop chalao”</p>
          </li>
          <li>
            <span className="l-step-n">2</span>
            <h3>It understands the moment</h3>
            <p>Follow up questions use what is already on the board.</p>
            <p className="l-quote">“Now show it in Python”</p>
          </li>
          <li>
            <span className="l-step-n">3</span>
            <h3>It draws, step by step</h3>
            <p>Every step has a caption. Slow it down or replay it.</p>
            <p className="l-quote">“Slower” · “Replay”</p>
          </li>
        </ol>
      </Section>

      <Section id="languages" eyebrow="Made for India" title={<>It speaks the way <em>India teaches.</em></>} sub="Mix English and Hindi in one sentence. Every line here works today." tone="dark">
        <div className="l-phrases">
          {PHRASES.map((p) => (
            <div key={p.said} className="l-phrase">
              <p className="l-phrase-said">“{p.said}”</p>
              <p className="l-phrase-means">{p.means}</p>
              <span className="l-phrase-lang">{p.lang}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="subjects" eyebrow="Four subjects" title={<>One board for <em>the whole timetable.</em></>}>
        <div className="l-subjects">
          {SUBJECTS.map((s) => (
            <SubjectCard key={s.domain} s={s} />
          ))}
        </div>
      </Section>

      <section className="l-section l-feature">
        <div className="l-wrap l-feature-grid">
          <div>
            <p className="l-eyebrow">See inside the computer</p>
            <h2 className="l-title">Code, <em>running in memory.</em></h2>
            <p className="l-sub">Say, type or paste a program. BoardBol runs it line by line and shows every variable and every call.</p>
            <ul className="l-ticks">
              <li>C, Java and Python, switch with one word</li>
              <li>Recursion: every call a frame, every return a value</li>
              <li>Mistakes explained, like an index out of bounds</li>
            </ul>
            <button type="button" className="l-btn l-btn-ghost" onClick={() => tryExample('factorial of 4 using recursion', 'Recursion and the call stack')}>
              Try recursion
            </button>
          </div>
          <div className="l-feature-shot">{codeThumb && <BoardThumb scene={codeThumb.scene} step={codeThumb.step} />}</div>
        </div>
      </section>

      <TaglineReveal />

      <Section id="pricing" eyebrow="Pricing" title={<>Try it free. <em>Teach with Pro.</em></>} sub="Start now with no account. Pro unlocks every language, natural speech and your own code.">
        <Pricing onStart={start} />
      </Section>

      <Faq />

      <section className="l-final">
        <div className="l-wrap">
          <h2>Your next “but how?” deserves <em>a better answer.</em></h2>
          <button type="button" className="l-btn l-btn-arrow l-btn-light" onClick={start}>
            Start teaching, free
          </button>
        </div>
      </section>

      <footer className="l-foot">
        <div className="l-wrap l-foot-row">
          <span className="l-brand-sm">
            <LogoMark size={20} /> BoardBol
          </span>
          <span>India’s voice-first teaching board</span>
          <span>© 2026 BoardBol</span>
        </div>
      </footer>
    </div>
  );
}
