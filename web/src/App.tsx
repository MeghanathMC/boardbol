import { useCallback } from 'react';
import { useBoard } from './store/board';
import { useTheme } from './theme/useTheme';
import { Canvas } from './ui/Canvas';
import { Captions } from './ui/Captions';
import { CheatSheet } from './ui/CheatSheet';
import { Dock } from './ui/Dock';
import { StatusCluster } from './ui/StatusCluster';
import { StepPanel } from './ui/StepPanel';
import { TitlePill } from './ui/TitlePill';
import { ZoomPanel } from './ui/ZoomPanel';

export function App() {
  const theme = useBoard((s) => s.theme);
  const resolvedTheme = useTheme(theme);

  // T12 replaces this with the speech provider; for now it only flips the state.
  const toggleMic = useCallback(() => {
    const { mic, setMic, showReply } = useBoard.getState();
    if (mic === 'off') {
      setMic('listening');
      showReply({ key: 'caption.start' });
    } else {
      setMic('off');
    }
  }, []);

  // T33 wires demo mode through handleUtterance.
  const runDemo = useCallback(() => {}, []);

  return (
    <>
      <Canvas />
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
