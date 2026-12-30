import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { isEmptyRow, type Block } from '@/features/markdown/blocks/block';
import { readPlain } from '@/features/markdown/blocks/inline-text';
import { wordsOf } from '@/features/markdown/mini-app';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import type { TranslationKey } from '@/i18n/en';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export const ONLINE_ICONS = {
  weather: 'partly-sunny-outline',
  map: 'map-outline',
  photos: 'images-outline',
  currency: 'cash-outline',
} as const satisfies Record<string, IconName>;

export type BlockLabel = {
  icon: IconName;
  /** What kind of thing it is. */
  name: TranslationKey;
  /** Its first words. Empty if it has none. */
  words: string;
};

const allWords = (markdown: string) =>
  parseMarkdown(markdown).children.map(wordsOf).join(' ').replace(/\s+/g, ' ').trim();

/** A block in one line, while it is moved and for screen readers. */
export function describeBlock(block: Block): BlockLabel {
  switch (block.kind) {
    case 'text': {
      const words = allWords(block.markdown);
      if (block.style === 'quote')
        return { icon: 'bulb-outline', name: 'editor.part.quote', words };
      if (block.style === 'list') return { icon: 'list-outline', name: 'editor.part.list', words };
      return { icon: 'text-outline', name: 'editor.part.text', words };
    }
    case 'heading':
      return {
        icon: 'bookmark-outline',
        name: 'editor.part.heading',
        words: readPlain(block.markdown),
      };
    case 'tasks': {
      const names = block.rows.filter((row) => !isEmptyRow(row)).map(({ name }) => readPlain(name));
      const words = (block.title && readPlain(block.title.markdown)) || names.join(', ');
      if (block.list === 'steps')
        return { icon: 'footsteps-outline', name: 'editor.part.steps', words };
      if (block.list === 'items')
        return { icon: 'basket-outline', name: 'editor.part.items', words };
      return { icon: 'checkbox-outline', name: 'editor.part.checklist', words };
    }
    case 'facts':
      return { icon: 'time-outline', name: 'editor.part.facts', words: block.facts.join(' · ') };
    case 'table': {
      const words = block.title
        ? readPlain(block.title.markdown)
        : (block.cells[0] ?? []).map(readPlain).filter(Boolean).join(', ');
      return block.isNutrition
        ? { icon: 'nutrition-outline', name: 'editor.part.nutrition', words }
        : { icon: 'grid-outline', name: 'editor.part.table', words };
    }
    case 'photo':
      return {
        icon: 'image-outline',
        name: 'editor.part.photo',
        words: allWords(block.text) || block.alt,
      };
    case 'online': {
      const { part } = block;
      return {
        icon: ONLINE_ICONS[part.kind],
        name: `editor.part.${part.kind}`,
        words: part.kind === 'currency' ? `${part.from} → ${part.to}` : part.words,
      };
    }
    case 'app':
      return { icon: 'apps-outline', name: 'editor.part.app', words: block.title };
    case 'line':
      return { icon: 'remove-outline', name: 'editor.part.line', words: '' };
    case 'kept':
      return { icon: 'document-outline', name: 'editor.part.kept', words: allWords(block.source) };
  }
}
