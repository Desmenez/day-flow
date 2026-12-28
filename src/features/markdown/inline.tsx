import type { Definition, PhrasingContent, Root } from 'mdast';
import { toString } from 'mdast-util-to-string';
import { Linking, Text } from 'react-native';

import { isSafeLink } from './links';

/** Link and image addresses defined elsewhere in the document, by identifier. */
export type Definitions = ReadonlyMap<string, string>;

export function collectDefinitions(root: Root): Definitions {
  const definitions = root.children.filter(
    (node): node is Definition => node.type === 'definition',
  );
  return new Map(definitions.map(({ identifier, url }) => [identifier, url]));
}

type InlineProps = { nodes: PhrasingContent[]; definitions: Definitions };

/** Formatted text. Must be rendered inside a Text, whose style it inherits. */
export function Inline({ nodes, definitions }: InlineProps) {
  return nodes.map((node, index) => (
    <InlineNode key={index} node={node} definitions={definitions} />
  ));
}

function InlineNode({ node, definitions }: { node: PhrasingContent; definitions: Definitions }) {
  switch (node.type) {
    case 'text':
      return node.value;
    case 'strong':
      return (
        <Text className="font-bold">
          <Inline nodes={node.children} definitions={definitions} />
        </Text>
      );
    case 'emphasis':
      return (
        <Text className="italic">
          <Inline nodes={node.children} definitions={definitions} />
        </Text>
      );
    case 'delete':
      return (
        <Text className="line-through">
          <Inline nodes={node.children} definitions={definitions} />
        </Text>
      );
    case 'inlineCode':
      return <Text className="bg-line font-mono text-label">{node.value}</Text>;
    case 'break':
      return '\n';
    case 'html':
      // Assistants often use <br> for line breaks in tables. Other HTML is shown as text.
      return /^<br\s*\/?>$/i.test(node.value) ? '\n' : node.value;
    case 'link':
      return <Link url={node.url} nodes={node.children} definitions={definitions} />;
    case 'linkReference':
      return (
        <Link
          url={definitions.get(node.identifier) ?? ''}
          nodes={node.children}
          definitions={definitions}
        />
      );
    case 'image':
    case 'imageReference':
      return node.alt ?? '';
    case 'footnoteReference':
      return `[${node.label ?? node.identifier}]`;
    default:
      return toString(node);
  }
}

function Link({ url, nodes, definitions }: InlineProps & { url: string }) {
  const content = <Inline nodes={nodes} definitions={definitions} />;
  if (!isSafeLink(url)) return content;
  return (
    <Text
      accessibilityRole="link"
      className="text-accent underline"
      onPress={() => {
        Linking.openURL(url).catch((error: unknown) => console.warn('Could not open link', error));
      }}
    >
      {content}
    </Text>
  );
}
