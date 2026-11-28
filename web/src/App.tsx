import { useCallback, useEffect, useMemo } from 'react';
import { usePlayer } from './player/usePlayer';
import { WebSpeechProvider } from './providers/speech/webspeech';
import { WebTTS } from './providers/tts/webtts';
import { useBoard } from './store/board';
import { pipeline } from './store/pipeline';
import { configureReplies, narrateStep } from './store/replies';
import { useTheme } from './theme/useTheme';
import { Canvas } from './ui/Canvas';
import { Captions } from './ui/Captions';
import { CheatSheet } from './ui/CheatSheet';
import { Dock } from './ui/Dock';
import { SceneView } from './ui/SceneView';
import { StatusCluster } from './ui/StatusCluster';
import { StepPanel } from './ui/StepPanel';
import { TitlePill } from './ui/TitlePill';
import { ZoomPanel } from './ui/ZoomPanel';

export function App() {
  const theme = useBoard((s) => s.theme);
  const resolvedTheme = useTheme(theme);
  const speech = useMemo(() => new WebSpeechProvider(), []);
  usePlayer({ onStep: narrateStep });

  useEffect(() => {
    configureReplies({ tts: new WebTTS() });
  }, []);

  // Speech -> interim caption, or the full pipeline for final results.
  useEffect(() => {
    const offResult = speech.onResult((r) => {
      const { setInterim } = useBoard.getState();
      if (!r.isFinal) {
        setInterim(r.alternatives[0]?.transcript ?? '');
        return;
      }
      setInterim('');
      void pipeline.handleUtterance(r.alternatives);
    });
    const offError = speech.onError((e) => {
      const s = useBoard.getState();
      if (e === 'no-speech' || e === 'unknown') return;
      if (e === 'not-allowed') {
        s.setMic('off');
        s.setBanner('micBlocked');
        s.showReply({ key: 'micBlocked', tone: 'warn' });
      } else if (e === 'unsupported') {
        s.setMic('off');
        s.setBanner('unsupportedBrowser');
        s.showReply({ key: 'unsupportedBrowser', tone: 'warn' });
      } else if (e === 'network') {
        s.setBanner('network');
        s.showReply({ key: 'network', tone: 'warn' });
      }
    });
    return () => {
      offResult();
      offError();
      speech.stop();
    };
  }, [speech]);

  const toggleMic = useCallback(() => {
    const s = useBoard.getState();
    if (s.mic === 'off') {
      if (!speech.isSupported()) {
        s.setBanner('unsupportedBrowser');
        s.showReply({ key: 'unsupportedBrowser', tone: 'warn' });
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

  // T33 wires demo mode through handleUtterance.
  const runDemo = useCallback(() => {}, []);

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
      <Dock onMicToggle={toggleMic} onDemo={runDemo} />
    </>
  );
}
