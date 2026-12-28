import Ionicons from '@expo/vector-icons/Ionicons';
import type {
  Image,
  ImageReference,
  List,
  ListItem,
  Paragraph,
  PhrasingContent,
  RootContent,
} from 'mdast';
import { memo, useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { collectDefinitions, Inline, type Definitions } from './inline';
import { MarkdownImage } from './markdown-image';
import { MarkdownTable } from './markdown-table';
import { parseMarkdown } from './parse-markdown';
import { withoutRepeatedTitle } from './without-repeated-title';

type MarkdownViewProps = {
  source: string;
  /** Already shown above, so an identical first heading is left out. */
  title?: string;
};

/** Shows Markdown as native views. Read-only: task checkboxes show their written state. */
export const MarkdownView = memo(function MarkdownView({ source, title }: MarkdownViewProps) {
  const { nodes, definitions } = useMemo(() => {
    const root = parseMarkdown(source);
    return {
      nodes: withoutRepeatedTitle(root.children, title),
      definitions: collectDefinitions(root),
    };
  }, [source, title]);

  return <Blocks nodes={nodes} definitions={definitions} />;
});

type BlocksProps = { nodes: RootContent[]; definitions: Definitions };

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
      return (
        <Text
          variant={node.depth === 1 ? 'heading' : node.depth === 2 ? 'title' : 'strong'}
          accessibilityRole="header"
          className={node.depth === 1 ? '' : 'mt-2'}
        >
          <Inline nodes={node.children} definitions={definitions} />
        </Text>
      );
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
        <ScrollView
          horizontal
          className="rounded-card border border-line bg-surface"
          contentContainerClassName="p-4"
        >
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

function ParagraphBlock({ node, definitions }: { node: Paragraph; definitions: Definitions }) {
  return splitAroundImages(node.children).map((segment, index) =>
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
      {node.children.map((item, index) => (
        <View key={index} className="flex-row gap-3">
          <ListMarker item={item} number={node.ordered ? firstNumber + index : null} />
          <View className="flex-1 gap-2">
            {item.children.map((child, childIndex) => (
              <Block key={childIndex} node={child} definitions={definitions} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function ListMarker({ item, number }: { item: ListItem; number: number | null }) {
  const themeColors = useThemeColors();

  if (typeof item.checked === 'boolean') {
    return (
      <View
        accessible
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked, disabled: true }}
        className="h-[26px] justify-center"
      >
        <Ionicons
          name={item.checked ? 'checkbox' : 'square-outline'}
          size={22}
          color={item.checked ? themeColors.accent : themeColors['ink-muted']}
        />
      </View>
    );
  }
  return (
    <Text tone="muted" className="min-w-[14px] text-right">
      {number === null ? '•' : `${number}.`}
    </Text>
  );
}
