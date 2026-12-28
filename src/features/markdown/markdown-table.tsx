import type { Table } from 'mdast';
import { toString } from 'mdast-util-to-string';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';

import { Inline, type Definitions } from './inline';
import { getColumnWidths } from './table-layout';

const ALIGNMENT = { left: 'text-left', center: 'text-center', right: 'text-right' } as const;

export function MarkdownTable({ node, definitions }: { node: Table; definitions: Definitions }) {
  const [availableWidth, setAvailableWidth] = useState(0);
  const text = node.children.map((row) => row.children.map((cell) => toString(cell)));
  const widths = getColumnWidths(text, availableWidth);

  return (
    <View
      onLayout={(event) => setAvailableWidth(Math.floor(event.nativeEvent.layout.width) - 2)}
      className="overflow-hidden rounded-card border border-line bg-surface"
    >
      <ScrollView horizontal>
        <View>
          {node.children.map((row, rowIndex) => (
            <View
              key={rowIndex}
              className={`flex-row ${rowIndex > 0 ? 'border-t border-line' : ''}`}
            >
              {widths.map((width, column) => (
                <View key={column} style={{ width }} className="px-3 py-2">
                  <Text
                    variant={rowIndex === 0 ? 'strong' : 'body'}
                    className={ALIGNMENT[node.align?.[column] ?? 'left']}
                  >
                    <Inline
                      nodes={row.children[column]?.children ?? []}
                      definitions={definitions}
                    />
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
