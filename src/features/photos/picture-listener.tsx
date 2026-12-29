import { useEffect } from 'react';
import { AppState } from 'react-native';

import { startMakingPictures } from './picture-store';

/** After the first screen is drawn. */
const START_DELAY_MS = 3_000;

/** Makes the pictures that saved plans still wait for, while Dayflow is open. */
export function PictureListener() {
  useEffect(() => {
    const start = setTimeout(startMakingPictures, START_DELAY_MS);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') startMakingPictures();
    });
    return () => {
      clearTimeout(start);
      appState.remove();
    };
  }, []);
  return null;
}
