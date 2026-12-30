import type {
  Image,
  ImageReference,
  List,
  Paragraph,
  PhrasingContent,
  RootContent,
  Table,
} from 'mdast';
import { toString } from 'mdast-util-to-string';
import { memo, useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { MiniAppCard } from '@/features/mini-apps/mini-app-card';
import { OnlineCard } from '@/features/online/online-card';

import { ContentLanguageContext, languageOfText } from './content-language';
import { FactsRow } from './facts-row';
import { collectDefinitions, Inline, type Definitions } from './inline';
import { listTasks } from './list-tasks';
import { MarkdownImage } from './markdown-image';
import { MarkdownTable } from './markdown-table';
import { readMiniApp, wordsOf } from './mini-app';
import { NutritionCard } from './nutrition-card';
import { readOnlineParts } from './online-part';
import { parseMarkdown } from './parse-markdown';
import { readPhotoLook, type PhotoSide } from './photo-look';
import { isTaskList, readFacts, readNutrition } from './plan-parts';
import { lineLook, TaskCard } from './task-card';
import { TaskItem } from './task-item';
import { TaskPositionsContext } from './task-state';
import { withoutRepeatedTitle } from './without-repeated-title';

type MarkdownViewProps = {
  source: string;
  /** Already shown above, so an identical first heading is left out. */
  title?: string;
};

/**
 * Shows Markdown as native views. Checkboxes are read-only unless there is a
 * TaskStateContext around it. Changing that state doesn't parse or draw the text again.
 */
export const MarkdownView = memo(function MarkdownView({ source, title }: MarkdownViewProps) {
  const { nodes, definitions, taskPositions, language } = useMemo(() => {
    const root = parseMarkdown(source);
    return {
      nodes: withoutRepeatedTitle(root.children, title),
      definitions: collectDefinitions(root),
      language: languageOfText(root.children.map(wordsOf).join(' ')),
      taskPositions: new Map(listTasks(root).map((task, position) => [task.node, position])),
    };
  }, [source, title]);

  return (
    <TaskPositionsContext value={taskPositions}>
      <ContentLanguageContext value={language}>
        <Document nodes={nodes} definitions={definitions} />
      </ContentLanguageContext>
    </TaskPositionsContext>
  );
});

type BlocksProps = { nodes: RootContent[]; definitions: Definitions };

/** Only the top level has cards: a card in a card would be too much. */
function Document({ nodes, definitions }: BlocksProps) {
  const depths = nodes.flatMap((node) => (node.type === 'heading' ? [node.depth] : []));
  // The parts of an AI plan are under "###". Without larger headings, those are the main ones.
  const raise = depths.length > 0 ? Math.max(0, Math.min(...depths) - 2) : 0;
  return (
    <View className="gap-4">
      {nodes.map((node, index) => {
        if (node.type === 'heading') {
          return <Heading key={index} node={node} raise={raise} definitions={definitions} />;
        }
        if (node.type === 'list' && isTaskList(node)) {
          const above = nodes[index - 1];
          return (
            <TaskCard
              key={index}
              list={node}
              definitions={definitions}
              heading={above?.type === 'heading' ? toString(above) : undefined}
              renderBlock={(child, key) => (
                <Block key={key} node={child} definitions={definitions} />
              )}
            />
          );
        }
        if (node.type === 'table') {
          return <TableBlock key={index} node={node} definitions={definitions} />;
        }
        const miniApp = readMiniApp(node);
        if (miniApp) return <MiniAppCard key={index} {...miniApp} />;
        const online = node.type === 'paragraph' ? readOnlineParts(node) : undefined;
        if (online) {
          return online.map((part, at) => <OnlineCard key={`${index}/${at}`} part={part} />);
        }
        const facts = node.type === 'paragraph' ? readFacts(node) : undefined;
        if (facts) return <FactsRow key={index} facts={facts} />;
        return <Block key={index} node={node} definitions={definitions} />;
      })}
    </View>
  );
}

function TableBlock({ node, definitions }: { node: Table; definitions: Definitions }) {
  const nutrition = readNutrition(node);
  if (nutrition) return <NutritionCard {...nutrition} />;
  return <MarkdownTable node={node} definitions={definitions} />;
}

type HeadingProps = {
  node: Extract<RootContent, { type: 'heading' }>;
  definitions: Definitions;
  /** How many levels larger it is drawn. */
  raise?: number;
};

function Heading({ node, definitions, raise = 0 }: HeadingProps) {
  const depth = node.depth - raise;
  return (
    <Text
      variant={depth <= 1 ? 'heading' : depth === 2 ? 'title' : 'strong'}
      accessibilityRole="header"
      className={depth <= 1 ? '' : 'mt-2'}
    >
      <Inline nodes={node.children} definitions={definitions} />
    </Text>
  );
}

function Blocks({ nodes, definitions }: BlocksProps) {
  return (
    <View className="gap-4">
      {nodes.map((node, index) => (
        <Block key={index} node={node} definitions={definitions} />
      ))}
    </View>
  );
}

function Block({ node, definitions }: { node: RootContent; definitions: Definitions }) {
  switch (node.type) {
    case 'heading':
      return <Heading node={node} definitions={definitions} />;
    case 'paragraph':
      return <ParagraphBlock node={node} definitions={definitions} />;
    case 'list':
      return <ListBlock node={node} definitions={definitions} />;
    case 'table':
      return <MarkdownTable node={node} definitions={definitions} />;
    case 'blockquote':
      return (
        <View className="border-l-2 border-accent pl-4">
          <Blocks nodes={node.children} definitions={definitions} />
        </View>
      );
    case 'code':
      return (
        <ScrollView horizontal className="rounded-card bg-surface" contentContainerClassName="p-4">
          <Text variant="code">{node.value}</Text>
        </ScrollView>
      );
    case 'thematicBreak':
      return <View className="my-2 h-px bg-line" />;
    case 'html':
      return <Text tone="muted">{node.value}</Text>;
    case 'footnoteDefinition':
      return (
        <View className="flex-row gap-2">
          <Text variant="caption">[{node.label ?? node.identifier}]</Text>
          <View className="flex-1">
            <Blocks nodes={node.children} definitions={definitions} />
          </View>
        </View>
      );
    default:
      // Front matter and link definitions aren't part of the visible document.
      return null;
  }
}

type ImageNode = Image | ImageReference;
type Segment = { type: 'text'; nodes: PhrasingContent[] } | { type: 'image'; node: ImageNode };

/** Images can't sit inside native text, so they split the paragraph around them. */
function splitAroundImages(nodes: PhrasingContent[]): Segment[] {
  const segments: Segment[] = [];
  for (const node of nodes) {
    const last = segments.at(-1);
    if (node.type === 'image' || node.type === 'imageReference') {
      segments.push({ type: 'image', node });
    } else if (last?.type === 'text') {
      last.nodes.push(node);
    } else {
      segments.push({ type: 'text', nodes: [node] });
    }
  }
  return segments.filter(
    (segment) =>
      segment.type === 'image' ||
      segment.nodes.some((node) => node.type !== 'text' || node.value.trim() !== ''),
  );
}

/** Where a photo with a size stands. Its words are on the other side. */
const SIDES: Record<PhotoSide, string> = {
  left: 'flex-row',
  center: 'flex-row justify-center',
  right: 'flex-row-reverse',
};

/** The words beside a photo, without the space that keeps them apart from it in the text. */
function withoutFirstSpace(nodes: PhrasingContent[]): PhrasingContent[] {
  const [first, ...others] = nodes;
  if (first?.type !== 'text') return nodes;
  return [{ ...first, value: first.value.trimStart() }, ...others];
}

function ParagraphBlock({ node, definitions }: { node: Paragraph; definitions: Definitions }) {
  const [first, ...others] = node.children;
  const look = first?.type === 'image' ? readPhotoLook(first.title) : undefined;
  if (first?.type === 'image' && look) {
    const words = splitAroundImages(withoutFirstSpace(others));
    return (
      <View className={`gap-4 ${SIDES[look.side]}`}>
        <View style={{ width: `${look.width}%` }}>
          <MarkdownImage alt={first.alt ?? ''} url={first.url} fillsWidth />
        </View>
        {words.length > 0 ? (
          <View className="flex-1 gap-4">
            <Segments segments={words} definitions={definitions} />
          </View>
        ) : null}
      </View>
    );
  }
  return <Segments segments={splitAroundImages(node.children)} definitions={definitions} />;
}

function Segments({ segments, definitions }: { segments: Segment[]; definitions: Definitions }) {
  return segments.map((segment, index) =>
    segment.type === 'text' ? (
      <Text key={index}>
        <Inline nodes={segment.nodes} definitions={definitions} />
      </Text>
    ) : (
      <MarkdownImage
        key={index}
        alt={segment.node.alt ?? ''}
        url={
          segment.node.type === 'image'
            ? segment.node.url
            : (definitions.get(segment.node.identifier) ?? '')
        }
      />
    ),
  );
}

function ListBlock({ node, definitions }: { node: List; definitions: Definitions }) {
  const firstNumber = node.start ?? 1;
  return (
    <View className="gap-2">
      {node.children.map((item, index) => {
        const [first, ...others] = item.children;
        const hasLine = typeof item.checked === 'boolean' && first?.type === 'paragraph';
        const blocks = (hasLine ? others : item.children).map((child, childIndex) => (
          <Block key={childIndex} node={child} definitions={definitions} />
        ));
        if (typeof item.checked === 'boolean') {
          const look = hasLine ? lineLook(first, 'plain', definitions) : { title: null };
          return (
            <TaskItem key={index} item={item} {...look}>
              {blocks.length > 0 ? blocks : null}
            </TaskItem>
          );
        }
        return (
          <View key={index} className="flex-row gap-3">
            <Text tone="muted" className="min-w-[14px] text-right">
              {node.ordered ? `${firstNumber + index}.` : '•'}
            </Text>
            <View className="flex-1 gap-2">{blocks}</View>
          </View>
        );
      })}
    </View>
  );
}
