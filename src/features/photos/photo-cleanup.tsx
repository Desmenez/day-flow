import { useEffect } from 'react';

import { removeUnusedPhotos } from './photo-store';

/** After the first screen is drawn, and before the backup that follows the start. */
const START_DELAY_MS = 2_000;

/** Removes pictures that nothing uses any more, once after each start. */
export function PhotoCleanup() {
  useEffect(() => {
    const start = setTimeout(removeUnusedPhotos, START_DELAY_MS);
    return () => clearTimeout(start);
  }, []);
  return null;
}
