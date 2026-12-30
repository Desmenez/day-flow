import { useCallback, useMemo } from 'react';

import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository } from '@/features/activities/activity-store';
import { splitCover } from '@/features/markdown/photo-text';
import { templateRepository } from '@/features/templates/template-store';

/** Every date of a repeat has the same text, and reading one takes a while. */
const known = new Map<string, string | undefined>();
const MAX_KNOWN = 300;

function coverOf(markdown: string): string | undefined {
  if (!known.has(markdown)) {
    if (known.size >= MAX_KNOWN) known.clear();
    known.set(markdown, splitCover(markdown).cover);
  }
  return known.get(markdown);
}

function coversOf(texts: ReadonlyMap<string, string>): ReadonlyMap<string, string> {
  const covers = new Map<string, string>();
  for (const [id, markdown] of texts) {
    const cover = coverOf(markdown);
    if (cover) covers.set(id, cover);
  }
  return covers;
}

/** The same as `useCovers`, for every template. */
export function useTemplateCovers(): ReadonlyMap<string, string> {
  const texts = useDatabaseQuery(templateRepository.listTextsWithPhotos);
  return useMemo(() => coversOf(texts), [texts]);
}

/** The IDs of the cover photos of these activities, by activity. Most have none. */
export function useCovers(ids: readonly string[]): ReadonlyMap<string, string> {
  // The same activities, in a new list, don't have to be read again.
  const key = ids.join('\n');
  const texts = useDatabaseQuery(
    useCallback(() => activityRepository.listTextsWithPhotos(key ? key.split('\n') : []), [key]),
  );
  return useMemo(() => coversOf(texts), [texts]);
}
