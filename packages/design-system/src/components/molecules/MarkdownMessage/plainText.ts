import { latexToReadable } from '../../../utils/latex';
import { MdBlock, MdInline, parseInline, parseMarkdown } from './parseMarkdown';

/** Markdown → plain text for copying, pasting into a chat, or a one-line
 * preview: markers go, list bullets become "•", maths becomes readable
 * Unicode, links keep their address when it differs from their text. */
export function markdownToPlainText(text: string): string {
  return blocksText(parseMarkdown(text)).replace(/\n{3,}/g, '\n\n').trim();
}

function inlines(nodes: MdInline[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
        case 'code':
          return n.text;
        case 'math':
          return latexToReadable(n.tex);
        case 'break':
          return '\n';
        case 'link': {
          const label = inlines(n.children);
          return label === n.url || n.url.endsWith(label) ? label : `${label} (${n.url})`;
        }
        default:
          return inlines(n.children);
      }
    })
    .join('');
}

function blocksText(blocks: MdBlock[], depth = 0): string {
  const pad = '  '.repeat(depth);
  return blocks
    .map((b): string => {
      switch (b.type) {
        case 'paragraph':
        case 'heading':
          return inlines(b.inlines);
        case 'rule':
          return '';
        case 'code':
          return b.code;
        case 'math':
          return latexToReadable(b.tex);
        case 'quote':
          return blocksText(b.blocks, depth);
        case 'callout':
          return [b.title, blocksText(b.blocks, depth)].filter(Boolean).join('\n');
        case 'list':
          return b.items
            .map((item, i) => {
              const marker = item.checked !== null ? (item.checked ? '☑' : '☐') : b.ordered ? `${b.start + i}.` : '•';
              const [first = '', ...rest] = blocksText(item.blocks, depth + 1).split('\n');
              return [`${pad}${marker} ${first.trimStart()}`, ...rest].join('\n');
            })
            .join('\n');
        case 'table':
          return [b.header, ...b.rows].map((row) => row.map((c) => inlines(parseInline(c))).join(' | ')).join('\n');
        case 'stats':
          return b.items.map((s) => `${s.label}: ${s.value}${s.note ? ` (${s.note})` : ''}`).join('\n');
        case 'chart':
          return [b.title, ...b.bars.map((bar) => `${bar.label}: ${bar.display}`)].filter(Boolean).join('\n');
      }
    })
    .filter((s) => s !== '')
    .join(depth > 0 ? '\n' : '\n\n');
}

