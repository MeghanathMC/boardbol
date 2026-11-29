import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Domain } from '../core/types';
import { runDemo } from '../demo/runDemo';
import { getScene } from '../scenes/registry';
import { STAGE_H, STAGE_W } from '../scenes/shared/stage';
import { useBoard } from '../store/board';
import { runSaid } from '../store/pipeline';
import { useProjects } from '../store/projects';
import { themeVars } from '../theme/useTheme';
import { BoardThumb } from './BoardThumb';
import { LogoMark, MicIcon, MoonIcon, SunIcon } from './icons';
import { previewOf, type Preview } from './preview';

const GITHUB = 'https://github.com/MeghanathMC/boardbol';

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
  { domain: 'cs', title: 'Computer science', topics: 'Arrays, searching, sorting, linked lists, graphs, loops, functions and recursion', said: ['shortest path from A to F'] },
  { domain: 'maths', title: 'Maths', topics: 'Right triangles and Pythagoras, with the squares on each side', said: ['right triangle with sides 3 and 4, show squares'] },
  { domain: 'physics', title: 'Physics', topics: 'Projectile motion: velocity split, flight, maximum height and range', said: ['throw a ball at 60 degrees at 18 metres per second'] },
  { domain: 'chemistry', title: 'Chemistry', topics: 'Atomic structure: nucleus and electron shells for the first 20 elements', said: ['show the structure of chlorine'] },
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
  { said: 'A se F tak shortest path', means: 'Dijkstra’s algorithm from A to F', lang: 'Hinglish' },
  { said: 'sodium ka structure dikhao', means: 'The Bohr model of sodium', lang: 'Hinglish' },
  { said: '3 ka table', means: 'A multiplication-table loop, in memory', lang: 'Hinglish' },
  { said: 'Throw a ball at 45 degrees', means: 'A projectile with its height and range', lang: 'English' },
  { said: 'Now show it in Python', means: 'The same program, in another language', lang: 'English' },
];

const NEXT_LANGUAGES = ['हिन्दी', 'தமிழ்', 'తెలుగు', 'বাংলা', 'मराठी', 'ಕನ್ನಡ', 'ગુજરાતી', 'മലയാളം'];

function Pricing({ onStart }: { onStart(): void }) {
  const [yearly, setYearly] = useState(true);
  return (
    <>
      <div className="billing" role="radiogroup" aria-label="Billing period">
        <button type="button" role="radio" aria-checked={!yearly} className={!yearly ? 'is-on' : ''} onClick={() => setYearly(false)}>
          Monthly
        </button>
        <button type="button" role="radio" aria-checked={yearly} className={yearly ? 'is-on' : ''} onClick={() => setYearly(true)}>
          Yearly <span className="save">Save 37%</span>
        </button>
      </div>
      <div className="plans">
        <article className="plan">
          <h3>Free</h3>
          <p className="plan-for">For every teacher, forever</p>
          <p className="price">
            <span className="amount">₹0</span>
          </p>
          <button type="button" className="l-btn l-btn-ghost" onClick={onStart}>
            Start teaching
          </button>
          <ul>
            <li>All four subjects and every topic</li>
            <li>Built-in phrases in English and Hinglish</li>
            <li>Code in memory: C, Java and Python</li>
            <li>Unlimited boards and replays on your device</li>
            <li>Speak freely: 25 sentences a day</li>
            <li>Run an open model on your own computer</li>
          </ul>
        </article>
        <article className="plan plan-pro">
          <p className="plan-badge">Coming soon</p>
          <h3>Pro</h3>
          <p className="plan-for">For teachers who teach every day</p>
          <p className="price">
            <span className="amount">{yearly ? '₹1,499' : '₹199'}</span>
            <span className="per">{yearly ? '/ year' : '/ month'}</span>
          </p>
          <p className="price-note">{yearly ? 'About ₹125 a month' : 'Billed monthly'}</p>
          <button type="button" className="l-btn l-btn-primary" disabled>
            Launching soon
          </button>
          <ul>
            <li>Everything in Free</li>
            <li>Speak freely without limits, with follow-ups</li>
            <li>Your boards on every device</li>
            <li>Share a replay link with students</li>
            <li>Export a lesson as a video for WhatsApp</li>
            <li>New Indian languages first</li>
          </ul>
        </article>
      </div>
      <p className="plans-note">
        Schools and coaching institutes: one plan for every teacher, with training. <a href={`${GITHUB}/issues`} target="_blank" rel="noreferrer">Talk to us</a>
      </p>
    </>
  );
}

const FAQ = [
  { q: 'Do I need an account?', a: 'No. Open BoardBol and start teaching. Your boards are saved in your browser.' },
  { q: 'Which browsers work?', a: 'Chrome or Edge on a laptop. Voice uses the browser’s speech recognition, which needs an internet connection; the drawing itself runs on your computer.' },
  { q: 'Does it understand Hindi?', a: 'It understands English and Hinglish today: “12 ko search karo”, “sodium ka structure dikhao”. Hindi in Devanagari and other Indian languages are next.' },
  { q: 'What if it hears me wrong?', a: 'Every step has a caption, so the class sees what was understood. If it isn’t sure, it asks instead of drawing something wrong. Short words like “pause”, “slower” and “undo” work instantly.' },
];

/** The public front page: what BoardBol is, why it matters, and a way in with no sign-up. */
export function Landing({ resolvedTheme }: { resolvedTheme: 'light' | 'dark' }) {
  const { showApp, create } = useProjects.getState();
  const setTheme = useBoard((s) => s.setTheme);
  const codeThumb = useThumb(['factorial of 4 using recursion'], 11);
  const topRef = useRef<HTMLDivElement>(null);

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
            <button type="button" onClick={() => go('languages')}>Languages</button>
            <button type="button" onClick={() => go('pricing')}>Pricing</button>
            <button type="button" onClick={() => go('open')}>Open source</button>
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
              India’s first voice-first teaching board
            </p>
            <h1>
              Teach in your language.
              <br />
              <span className="l-grad">Watch it come alive.</span>
            </h1>
            <p className="l-lead">Speak the concept in English or Hinglish. BoardBol draws it on the board as you teach: loops, recursion, graphs, projectiles and atoms, step by step.</p>
            <div className="l-cta">
              <button type="button" className="l-btn l-btn-primary" onClick={start}>
                Start teaching, free
              </button>
              <button type="button" className="l-btn l-btn-ghost" onClick={demo}>
                Watch the demo
              </button>
            </div>
            <p className="l-trust">
              <span>No sign-up</span>
              <span>Runs in your browser</span>
              <span>Built in India</span>
            </p>
          </div>
          <LiveBoard />
        </div>
      </section>

      <Section id="problem" eyebrow="The problem" title="Chalk can’t move. Concepts do." sub="The moment a student asks “but how does it work?”, the answer is something moving: a loop changing a value, a call waiting on the stack, a ball in flight.">
        <div className="l-cards3">
          <article className="l-card">
            <span className="l-num">01</span>
            <h3>Students memorise instead of understanding</h3>
            <p>What happens inside a loop or a recursive call is invisible on a static board, so it gets learnt by heart, and a new question breaks it.</p>
          </article>
          <article className="l-card">
            <span className="l-num">02</span>
            <h3>Animations are made before class</h3>
            <p>Videos and 3D lessons are fixed in advance. They can’t follow the question a student asks in the middle of the lesson.</p>
          </article>
          <article className="l-card">
            <span className="l-num">03</span>
            <h3>Tools expect English commands</h3>
            <p>Indian classrooms teach in a mix of English and Hindi. Software that only follows exact English commands slows the teacher down.</p>
          </article>
        </div>
      </Section>

      <Section id="how" eyebrow="How it works" title="Say it. The board keeps up." tone="soft">
        <ol className="l-steps">
          <li>
            <span className="l-step-n">1</span>
            <h3>Speak naturally</h3>
            <p>Press Space and talk the way you teach. Teaching talk is ignored; requests are drawn.</p>
            <p className="l-quote">“1 se 5 tak for loop chalao”</p>
          </li>
          <li>
            <span className="l-step-n">2</span>
            <h3>It understands the moment</h3>
            <p>Follow-ups use what is already on the board, so “now from B” or “try 30 degrees” just work.</p>
            <p className="l-quote">“Now show it in Python”</p>
          </li>
          <li>
            <span className="l-step-n">3</span>
            <h3>It draws, step by step</h3>
            <p>Every step is captioned. Slow it down, go back, or replay it when a student asks again.</p>
            <p className="l-quote">“Slower” · “Replay” · “Show the previous one”</p>
          </li>
        </ol>
      </Section>

      <Section id="languages" eyebrow="Made for India" title="It speaks the way India teaches." sub="Switch between English and Hindi in the same sentence. BoardBol understands both, and every one of these lines works today." tone="dark">
        <div className="l-phrases">
          {PHRASES.map((p) => (
            <div key={p.said} className="l-phrase">
              <p className="l-phrase-said">“{p.said}”</p>
              <p className="l-phrase-means">{p.means}</p>
              <span className="l-phrase-lang">{p.lang}</span>
            </div>
          ))}
        </div>
        <div className="l-next">
          <span className="l-next-label">Next</span>
          {NEXT_LANGUAGES.map((l) => (
            <span key={l} className="l-next-lang">
              {l}
            </span>
          ))}
        </div>
      </Section>

      <Section id="subjects" eyebrow="Four subjects" title="One board for the whole timetable.">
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
            <h2 className="l-title">Code, running in memory.</h2>
            <p className="l-sub">Type, paste or say a program. BoardBol runs it line by line and shows what the computer does: each variable in memory, every loop check, the call stack growing and unwinding.</p>
            <ul className="l-ticks">
              <li>C, Java and Python, switch with one word</li>
              <li>Stack and heap, with arrays and their addresses</li>
              <li>Recursion: every call a frame, every return a value</li>
              <li>Mistakes explained, from index out of bounds to stack overflow</li>
            </ul>
            <button type="button" className="l-btn l-btn-ghost" onClick={() => tryExample('factorial of 4 using recursion', 'Recursion and the call stack')}>
              Try recursion
            </button>
          </div>
          <div className="l-feature-shot">{codeThumb && <BoardThumb scene={codeThumb.scene} step={codeThumb.step} />}</div>
        </div>
      </section>

      <Section id="classroom" eyebrow="Built for real classrooms" title="Ready for the projector." tone="soft">
        <div className="l-cards4">
          <article className="l-mini">
            <h3>Captions on every step</h3>
            <p>Seen and heard: each step is written, and can be spoken aloud.</p>
          </article>
          <article className="l-mini">
            <h3>Replays</h3>
            <p>Show any earlier animation again, exactly as it was, in one click.</p>
          </article>
          <article className="l-mini">
            <h3>Your pace</h3>
            <p>From 0.25× to 2×. Every movement slows down, not just the pauses.</p>
          </article>
          <article className="l-mini">
            <h3>Works without AI</h3>
            <p>Built-in phrases need no AI at all. Free-form speech can run on an open model on the school’s own laptop.</p>
          </article>
        </div>
      </Section>

      <Section id="pricing" eyebrow="Pricing" title="Free for every teacher." sub="Start now with no account. Pro adds unlimited free-form speech and sharing when it launches.">
        <Pricing onStart={start} />
      </Section>

      <Section id="open" title="Built in the open." sub="Every line of BoardBol is public on GitHub: the board, the scenes, and the interpreter that runs code in memory. Schools can check it, run it on their own computers, and add their own subjects." tone="dark">
        <div className="l-open">
          <a className="l-btn l-btn-light" href={GITHUB} target="_blank" rel="noreferrer">
            View on GitHub
          </a>
          <span>Runs with Docker in one command. Works with open models on your own computer.</span>
        </div>
      </Section>

      <Section id="faq" title="Questions">
        <div className="l-faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <section className="l-final">
        <div className="l-wrap">
          <h2>Your next “but how?” deserves a better answer.</h2>
          <button type="button" className="l-btn l-btn-light" onClick={start}>
            Start teaching, free
          </button>
        </div>
      </section>

      <footer className="l-foot">
        <div className="l-wrap l-foot-row">
          <span className="l-brand-sm">
            <LogoMark size={20} /> BoardBol
          </span>
          <span>Voice-first teaching board · Made in India</span>
          <a href={GITHUB} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
