import { useMemo } from 'react';

import { useDatabaseQuery } from '@/db/use-database-query';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { templateRepository } from '../template-store';

import { compareReady, getReadyTemplates, type ReadyTemplate } from './ready-templates';

/** The ready-made templates in the language of the app, and what the Library has of them. */
export function useReady() {
  const { t, language } = useI18n();
  const templates = getReadyTemplates(language);
  const library = useDatabaseQuery(templateRepository.listWithText);
  const states = useMemo(() => compareReady(templates, library), [templates, library]);

  /** Adds new ones, and puts the new version in place of an old plain example. */
  const add = (chosen: readonly ReadyTemplate[]) =>
    attempt(t, () => {
      const found = chosen.map((template) => ({ ...template, state: states.get(template.id) }));
      templateRepository.import({
        add: found.flatMap(({ id, input, state }) => (state?.is === 'new' ? { id, input } : [])),
        update: found.flatMap(({ input, state }) =>
          state?.is === 'old' ? { id: state.id, input } : [],
        ),
      });
    });
  return { templates, states, add };
}
