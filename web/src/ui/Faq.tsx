import * as Accordion from '@radix-ui/react-accordion';

const FAQS: readonly { id: string; q: string; a: string }[] = [
  {
    id: 'account',
    q: 'Do I need an account?',
    a: 'No. Open BoardBol and start teaching. Your boards are saved in your browser, ready for the next class.',
  },
  {
    id: 'free',
    q: 'Is it free?',
    a: 'You can try it free: 3 boards in English with the core voice commands, no account needed. Pro, coming soon at ₹1,499 a month, adds unlimited boards, Hindi and Hinglish, natural speech with follow up questions, your own code and replays you can share with students. Students of government schools and colleges get Pro free by uploading their student ID card.',
  },
  {
    id: 'hindi',
    q: 'Does it understand Hindi?',
    a: 'It understands English and Hinglish today: “12 ko search karo”, “sodium ka structure dikhao”, even numbers said in Hindi. Hindi in Devanagari and other Indian languages are next.',
  },
  {
    id: 'browsers',
    q: 'Which browsers and devices work?',
    a: 'A laptop with a microphone, connected to a projector or a TV. Chrome and Edge always work; with BoardBol’s Indian speech recognition switched on, any modern browser does. Voice needs an internet connection; the drawing runs on your computer.',
  },
  {
    id: 'offline',
    q: 'Does it need AI or the internet?',
    a: 'The drawing runs on your computer, and the core voice commands need no AI at all. Natural speech can use an open model on the school’s own laptop. Speech recognition needs an internet connection.',
  },
  {
    id: 'mistakes',
    q: 'What if it hears me wrong?',
    a: 'Every step has a caption, so the class sees what was understood. If it isn’t sure, it asks instead of drawing something wrong, and short words like “pause”, “slower” and “undo” work instantly.',
  },
];

function Chevron() {
  return (
    <svg className="faq-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Two-column FAQ: a short intro on the left, one-open-at-a-time answers on the right. */
export function Faq() {
  return (
    <section id="faq" className="faq" aria-labelledby="faq-title">
      <div className="faq-grid">
        <div className="faq-intro">
          <span className="faq-label">FAQ</span>
          <h2 id="faq-title" className="faq-title">
            Questions, <em>answered.</em>
          </h2>
          <p className="faq-sub">The things teachers ask most. Still unsure? Open BoardBol and try it: no account, nothing to install.</p>
        </div>
        <div className="faq-list">
          <Accordion.Root type="single" collapsible defaultValue={FAQS[0]?.id}>
            {FAQS.map((item) => (
              <Accordion.Item key={item.id} value={item.id} className="faq-item">
                <Accordion.Header className="faq-header">
                  <Accordion.Trigger className="faq-trigger">
                    {item.q}
                    <Chevron />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="faq-content">
                  <p>{item.a}</p>
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </div>
      </div>
    </section>
  );
}
