import { useCallback, useEffect, useMemo } from 'react';
import { runDemo, stopDemo } from './demo/runDemo';
import { usePlayer } from './player/usePlayer';
import { fetchAiInfo } from './providers/llm/understandClient';
import { AutoSpeechProvider } from './providers/speech/auto';
import { AutoTTS } from './providers/tts/sarvam';
import { useBoard } from './store/board';
import { syncFromHash, useProjects } from './store/projects';
import { Home } from './ui/Home';
import { Landing } from './ui/Landing';
import { pipeline } from './store/pipeline';
import { configureReplies, narrateStep } from './store/replies';
import { useTheme } from './theme/useTheme';
import { Banner } from './ui/Banner';
import { Canvas } from './ui/Canvas';
import { Captions } from './ui/Captions';
import { CheatSheet } from './ui/CheatSheet';
import { ReplaysPanel } from './ui/ReplaysPanel';
import { CodeBar } from './ui/CodeBar';
import { CodeEditor } from './ui/CodeEditor';
import { Dock } from './ui/Dock';
import { SceneView } from './ui/SceneView';
import { StatusCluster } from './ui/StatusCluster';
import { StepPanel } from './ui/StepPanel';
import { TitlePill } from './ui/TitlePill';
import { ZoomPanel } from './ui/ZoomPanel';

export function App() {
  const theme = useBoard((s) => s.theme);
  const resolvedTheme = useTheme(theme);
  // Sarvam when the server has a key (any browser); the browser's own recogniser otherwise.
  const speech = useMemo(() => new AutoSpeechProvider(() => useBoard.getState().ai.sarvam === true), []);
  // BoardBol's voice: Sarvam's natural Indian voice with a key, the laptop's otherwise.
  const voice = useMemo(
    () =>
      new AutoTTS(
        () => useBoard.getState().ai.sarvamVoice === true,
        () => useBoard.getState().lastLanguage,
      ),
    [],
  );
  usePlayer({ onStep: narrateStep });
  const view = useProjects((s) => s.view);

  // "#/p/<id>" opens a board; back and forward move between home and boards.
  useEffect(() => {
    syncFromHash();
    window.addEventListener('popstate', syncFromHash);
    return () => window.removeEventListener('popstate', syncFromHash);
  }, []);

  useEffect(() => {
    configureReplies({ tts: voice });
    void fetchAiInfo().then((ai) => useBoard.getState().setAi(ai));
  }, [voice]);

  // Speech -> interim caption, or the full pipeline for final results.
  useEffect(() => {
    const offResult = speech.onResult((r) => {
      const { setInterim, banner, setBanner } = useBoard.getState();
      // Speech is arriving, so the service is back.
      if (banner === 'network') setBanner(null);
      // BoardBol's own voice coming back through the microphone is not a command.
      if (voice.isSpeaking()) return;
      if (!r.isFinal) {
        setInterim(r.alternatives[0]?.transcript ?? '');
        return;
      }
      setInterim('');
      // A real command takes over from the demo.
      if (useBoard.getState().demoRunning) stopDemo();
      void pipeline.handleUtterance(r.alternatives);
    });
    const offError = speech.onError((e) => {
      const s = useBoard.getState();
      if (e === 'no-speech' || e === 'unknown') return;
      if (e === 'not-allowed') {
        s.setMic('off');
        s.setBanner('micBlocked');
      } else if (e === 'unsupported') {
        s.setMic('off');
        s.setBanner('unsupportedBrowser');
      } else if (e === 'network') {
        s.setBanner('network');
      }
    });
    return () => {
      offResult();
      offError();
      speech.stop();
    };
  }, [speech, voice]);

  const toggleMic = useCallback(() => {
    const s = useBoard.getState();
    stopDemo();
    if (s.mic === 'off') {
      if (!speech.isSupported()) {
        s.setBanner('unsupportedBrowser');
        return;
      }
      s.setBanner(null);
      speech.start(s.lang);
      s.setMic('listening');
      s.showReply({ key: 'caption.start' });
    } else {
      speech.stop();
      s.setMic('off');
      s.setInterim('');
    }
  }, [speech]);

  // Leaving a board: the mic and the demo stop with it.
  useEffect(() => {
    if (view === 'board') return;
    stopDemo();
    speech.stop();
    const s = useBoard.getState();
    if (s.mic !== 'off') s.setMic('off');
    s.setInterim('');
  }, [view, speech]);

  // Demo button: start the scripted flow, or stop it if it is playing.
  const toggleDemo = useCallback(() => {
    if (useBoard.getState().demoRunning) stopDemo();
    else void runDemo();
  }, []);

  if (view === 'landing') return <Landing resolvedTheme={resolvedTheme} />;
  if (view === 'home') return <Home resolvedTheme={resolvedTheme} />;

  return (
    <>
      <Canvas>
        <SceneView />
      </Canvas>
      <TitlePill />
      <StatusCluster resolvedTheme={resolvedTheme} />
      <StepPanel />
      <ZoomPanel />
      <Captions />
      <CheatSheet />
      <ReplaysPanel />
      <CodeBar />
      <CodeEditor />
      <Banner onDemo={toggleDemo} />
      <Dock onMicToggle={toggleMic} onDemo={toggleDemo} />
    </>
  );
}
