import type { ListItem, Nodes, Root } from 'mdast';
import { toString } from 'mdast-util-to-string';

export type Task = {
  node: ListItem;
  /** Its own words, without formatting or the tasks below it. */
  text: string;
  /** The headings it is under, outermost first. */
  sections: string[];
  /** The list items it is nested in, outermost first. */
  parents: string[];
  /** As written in the Markdown. */
  checked: boolean;
};

const toPlainText = (node: Nodes | undefined) =>
  node ? toString(node).replace(/\s+/g, ' ').trim() : '';

/**
 * Every checkbox in the order it appears in the document. An activity stores its
 * ticks by this order, so changing it would move the ticks of saved activities.
 */
export function listTasks(root: Root): Task[] {
  const tasks: Task[] = [];
  let headings: { depth: number; text: string }[] = [];

  const visit = (node: Nodes, parents: string[]) => {
    let parentsBelow = parents;
    if (node.type === 'listItem') {
      const text = toPlainText(node.children[0]);
      if (typeof node.checked === 'boolean') {
        const sections = headings.map((heading) => heading.text);
        tasks.push({ node, text, sections, parents, checked: node.checked });
      }
      parentsBelow = [...parents, text];
    }
    if ('children' in node) node.children.forEach((child) => visit(child, parentsBelow));
  };

  for (const node of root.children) {
    if (node.type === 'heading') {
      const { depth } = node;
      headings = headings.filter((heading) => heading.depth < depth);
      headings.push({ depth, text: toPlainText(node) });
    } else {
      visit(node, []);
    }
  }
  return tasks;
}
