import { useEffect } from 'react';
import { AppState } from 'react-native';

import { backUp, hasBackupProblem, startCountingIfNew } from './backup-store';

/** Long enough for the first screen to be drawn and answer to taps. */
const START_DELAY_MS = 3_000;

/**
 * Backs up when the user leaves Dayflow. Not on a timer, because phones such as vivo's stop
 * background work. If Android closed the app too soon, opening it again catches up.
 */
export function BackupListener() {
  useEffect(() => {
    startCountingIfNew();
    const start = setTimeout(() => void backUp(), START_DELAY_MS);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background' || (state === 'active' && hasBackupProblem())) void backUp();
    });
    return () => {
      clearTimeout(start);
      appState.remove();
    };
  }, []);
  return null;
}
