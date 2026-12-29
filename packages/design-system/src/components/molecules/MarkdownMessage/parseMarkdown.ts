/** A small Markdown parser for chat answers (GitHub-flavoured subset plus
 * LaTeX maths). Pure TypeScript, no dependencies.
 *
 * Built for text that is still streaming in: it never throws, and whatever has
 * arrived so far parses to something sensible — an unclosed code fence is an
 * open code block, an unclosed `**` or `` ` `` stays literal, a table header
 * whose `---` row hasn't arrived yet is a paragraph until it does.
 *
 * Blocks: paragraphs, ATX headings, bullet/numbered/task lists (nested),
 * blockquotes, GitHub callouts (`> [!NOTE]` …), fenced code, ```` ```stats ````
 * and ```` ```chart ```` fences, display maths (`$$…$$`, `\[…\]`), pipe tables
 * and rules. Inlines: `**strong**`, `*em*`, `~~strike~~`, `` `code` ``,
 * `[links](url)`, bare URLs, inline maths (`$…$`, `\(…\)`), and hard breaks. */

export type MdInline =
  | { type: 'text'; text: string }
  | { type: 'strong'; children: MdInline[] }
  | { type: 'em'; children: MdInline[] }
  | { type: 'strike'; children: MdInline[] }
  | { type: 'code'; text: string }
  | { type: 'math'; tex: string }
  | { type: 'link'; url: string; children: MdInline[] }
  | { type: 'break' };

export type MdAlign = 'left' | 'center' | 'right';
export type CalloutVariant = 'note' | 'tip' | 'important' | 'warning' | 'caution';

export interface MdListItem {
  /** `true`/`false` for a task item (`- [x]` / `- [ ]`), else `null`. */
  checked: boolean | null;
  blocks: MdBlock[];
}

export interface MdStat {
  label: string;
  value: string;
  note?: string;
}

export interface MdBar {
  label: string;
  value: number;
  /** The value as written ("42%", "$1.2k"). */
  display: string;
}

export type MdBlock =
  | { type: 'paragraph'; inlines: MdInline[] }
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; inlines: MdInline[] }
  | { type: 'list'; ordered: boolean; start: number; items: MdListItem[] }
  | { type: 'quote'; blocks: MdBlock[] }
  | { type: 'callout'; variant: CalloutVariant; title: string | null; blocks: MdBlock[] }
  | { type: 'code'; lang: string; code: string; open: boolean }
  | { type: 'math'; tex: string }
  | {
      type: 'table';
      align: (MdAlign | null)[];
      header: string[];
      rows: string[][];
      /** Set when the table is a label column plus one all-numeric column
       * (3–12 rows): the same data as bars. */
      chart: MdBar[] | null;
    }
  | { type: 'stats'; items: MdStat[] }
  | { type: 'chart'; title: string | null; bars: MdBar[] }
  | { type: 'rule' };

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*#*[ \t]*$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}>/;
const LIST_ITEM = /^([ \t]*)([-*+•]|\d{1,9}[.)])(?:[ \t]+(.*)|[ \t]*$)/;
const TABLE_SEPARATOR = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const CALLOUT = /^\[!(note|tip|important|warning|caution|info|danger|success|example|question)\][ \t]*(.*)$/i;

const CALLOUT_ALIASES: Record<string, CalloutVariant> = {
  note: 'note',
  info: 'note',
  example: 'note',
  question: 'note',
  tip: 'tip',
  success: 'tip',
  important: 'important',
  warning: 'warning',
  caution: 'caution',
  danger: 'caution',
};

/** Parses Markdown into blocks. Never throws. */
export function parseMarkdown(text: string): MdBlock[] {
  try {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const blocks = parseBlocks(lines);
    // An answer that draws its own chart doesn't need a table's automatic
    // one as well: both would show the same numbers.
    if (someBlock(blocks, (b) => b.type === 'chart')) dropTableCharts(blocks);
    return blocks;
  } catch {
    return text ? [{ type: 'paragraph', inlines: [{ type: 'text', text }] }] : [];
  }
}

/** True when the text holds a block that needs the full width (code, a
 * table, a chart, maths, stats, a callout), so a bubble shouldn't shrink to
 * its text. */
export function hasWideBlocks(blocks: MdBlock[]): boolean {
  return blocks.some((b) => {
    switch (b.type) {
      case 'code':
      case 'table':
      case 'math':
      case 'stats':
      case 'chart':
      case 'callout':
        return true;
      case 'quote':
        return hasWideBlocks(b.blocks);
      case 'list':
        return b.items.some((item) => hasWideBlocks(item.blocks));
      default:
        return false;
    }
  });
}

function children(b: MdBlock): MdBlock[] {
  if (b.type === 'quote' || b.type === 'callout') return b.blocks;
  if (b.type === 'list') return b.items.flatMap((i) => i.blocks);
  return [];
}

function someBlock(blocks: MdBlock[], test: (b: MdBlock) => boolean): boolean {
  return blocks.some((b) => test(b) || someBlock(children(b), test));
}

function dropTableCharts(blocks: MdBlock[]): void {
  for (const b of blocks) {
    if (b.type === 'table') b.chart = null;
    dropTableCharts(children(b));
  }
}

function indentOf(line: string): number {
  let n = 0;
  for (const ch of line) {
    if (ch === ' ') n++;
    else if (ch === '\t') n += 4;
    else break;
  }
  return n;
}

const isBlank = (line: string) => line.trim() === '';

function isTableStart(lines: string[], i: number): boolean {
  const line = lines[i];
  const next = lines[i + 1];
  return line.includes('|') && next !== undefined && next.includes('-') && TABLE_SEPARATOR.test(next) && (next.includes('|') || line.trim().startsWith('|'));
}

function mathOpener(line: string): '$$' | '\\[' | null {
  const t = line.trim();
  if (t.startsWith('$$')) return '$$';
  if (t.startsWith('\\[')) return '\\[';
  return null;
}

/** Does this line start a block that ends a paragraph? */
function interrupts(lines: string[], i: number): boolean {
  const line = lines[i];
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    LIST_ITEM.test(line) ||
    mathOpener(line) !== null ||
    isTableStart(lines, i)
  );
}

function parseBlocks(lines: string[]): MdBlock[] {
  const blocks: MdBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1];
      const lang = fence[2].toLowerCase();
      const body: string[] = [];
      let open = true;
      i++;
      while (i < lines.length) {
        const t = lines[i].trim();
        if (t.startsWith(marker[0].repeat(marker.length)) && t.replace(new RegExp(`^\\${marker[0]}+`), '').trim() === '') {
          open = false;
          i++;
          break;
        }
        body.push(lines[i]);
        i++;
      }
      blocks.push(fencedBlock(lang, body, open));
      continue;
    }

    const opener = mathOpener(line);
    if (opener) {
      const closer = opener === '$$' ? '$$' : '\\]';
      const first = line.trim().slice(2);
      const sameLine = first.indexOf(closer);
      if (sameLine !== -1) {
        blocks.push({ type: 'math', tex: first.slice(0, sameLine).trim() });
        const rest = first.slice(sameLine + 2).trim();
        if (rest) blocks.push({ type: 'paragraph', inlines: parseInline(rest) });
        i++;
        continue;
      }
      const body: string[] = [first];
      i++;
      while (i < lines.length) {
        const at = lines[i].indexOf(closer);
        if (at !== -1) {
          body.push(lines[i].slice(0, at));
          i++;
          break;
        }
        body.push(lines[i]);
        i++;
      }
      const tex = body.join('\n').trim();
      if (tex) blocks.push({ type: 'math', tex });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        inlines: parseInline(heading[2] ?? ''),
      });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'rule' });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) {
        inner.push(lines[i].replace(/^ {0,3}> ?/, ''));
        i++;
      }
      blocks.push(quoteBlock(inner));
      continue;
    }

    if (isTableStart(lines, i)) {
      const header = splitRow(line);
      const align = splitRow(lines[i + 1]).map(alignOf);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && !isBlank(lines[i]) && lines[i].includes('|')) {
        const cells = splitRow(lines[i]);
        rows.push(header.map((_, c) => cells[c] ?? ''));
        i++;
      }
      blocks.push({
        type: 'table',
        header,
        align: header.map((_, c) => align[c] ?? null),
        rows,
        chart: tableChart(header, rows),
      });
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const { block, next } = parseList(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }

    // Paragraph: runs to a blank line or a line that starts another block.
    const para: string[] = [line.trim()];
    i++;
    while (i < lines.length && !isBlank(lines[i]) && !interrupts(lines, i)) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'paragraph', inlines: parseInline(para.join('\n')) });
  }
  return blocks;
}

function quoteBlock(inner: string[]): MdBlock {
  const callout = CALLOUT.exec(inner[0]?.trim() ?? '');
  if (callout) {
    const variant = CALLOUT_ALIASES[callout[1].toLowerCase()] ?? 'note';
    const title = callout[2].trim() || null;
    return { type: 'callout', variant, title, blocks: parseBlocks(inner.slice(1)) };
  }
  return { type: 'quote', blocks: parseBlocks(inner) };
}

function fencedBlock(lang: string, body: string[], open: boolean): MdBlock {
  if (lang === 'stats' || lang === 'stat') {
    const items = body.map(statLine).filter((s): s is MdStat => s !== null);
    if (items.length) return { type: 'stats', items };
  }
  if (lang === 'chart' || lang === 'bar' || lang === 'bars') {
    let title: string | null = null;
    const bars: MdBar[] = [];
    for (const raw of body) {
      const line = raw.trim();
      if (!line) continue;
      const t = /^title\s*:\s*(.+)$/i.exec(line);
      if (t) {
        title = t[1].trim();
        continue;
      }
      const stat = statLine(line);
      const value = stat ? parseNumber(stat.value) : null;
      if (stat && value !== null) bars.push({ label: stat.label, value, display: stat.value });
    }
    if (bars.length) return { type: 'chart', title, bars };
  }
  // Drop the indentation every line shares (models often indent fences).
  const indent = Math.min(...body.filter((l) => !isBlank(l)).map(indentOf), Infinity);
  const code = body.map((l) => (Number.isFinite(indent) ? l.slice(Math.min(indent, indentOf(l))) : l)).join('\n');
  return { type: 'code', lang, code: open ? code.replace(/\n+$/, '') : code, open };
}

/** `Label: value (note)` or `Label | value | note`. */
function statLine(raw: string): MdStat | null {
  const line = raw.trim().replace(/^[-*•]\s+/, '');
  if (!line) return null;
  let label: string;
  let rest: string;
  if (line.includes('|')) {
    const cells = splitRow(line);
    if (cells.length < 2) return null;
    return { label: stripInline(cells[0]), value: stripInline(cells[1]), note: cells[2] ? stripInline(cells[2]) : undefined };
  }
  const colon = line.indexOf(':');
  if (colon <= 0) return null;
  label = stripInline(line.slice(0, colon));
  rest = line.slice(colon + 1).trim();
  if (!rest) return null;
  const note = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(rest);
  if (note && note[1]) return { label, value: stripInline(note[1]), note: note[2] };
  return { label, value: stripInline(rest) };
}

function stripInline(s: string): string {
  return inlineText(parseInline(s.trim()));
}

/** Splits a pipe-table row, keeping `|` inside backticks or escaped. */
function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let cell = '';
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') {
      cell += '|';
      i++;
      continue;
    }
    if (ch === '`') inCode = !inCode;
    if (ch === '|' && !inCode) {
      cells.push(cell.trim());
      cell = '';
      continue;
    }
    cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

function alignOf(cell: string): MdAlign | null {
  const c = cell.trim();
  const left = c.startsWith(':');
  const right = c.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return null;
}

const NUMBER = /^([-+−]?)\s*[$€£₹¥]?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(%|[kKmMbB]n?|bn|million|billion|thousand)?$/;
const SCALE: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, bn: 1e9, thousand: 1e3, million: 1e6, billion: 1e9 };

/** "1,234", "$5.2k", "-12%", "3.5 million" → a number; anything else → null. */
export function parseNumber(raw: string): number | null {
  const m = NUMBER.exec(raw.trim().replace(/\*\*/g, ''));
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  const unit = (m[3] ?? '').toLowerCase();
  const scaled = n * (SCALE[unit] ?? 1);
  return m[1] === '-' || m[1] === '−' ? -scaled : scaled;
}

function tableChart(header: string[], rows: string[][]): MdBar[] | null {
  if (header.length !== 2 || rows.length < 3 || rows.length > 12) return null;
  const bars: MdBar[] = [];
  for (const row of rows) {
    const display = stripInline(row[1] ?? '');
    const value = parseNumber(display);
    if (value === null) return null;
    bars.push({ label: stripInline(row[0] ?? ''), value, display });
  }
  // A chart only says something when the values differ and none is negative.
  if (bars.some((b) => b.value < 0) || new Set(bars.map((b) => b.value)).size < 2) return null;
  return bars;
}

function parseList(lines: string[], start: number): { block: MdBlock; next: number } {
  const first = LIST_ITEM.exec(lines[start])!;
  const baseIndent = indentOf(first[1]);
  const ordered = /\d/.test(first[2]);
  const startNumber = ordered ? parseInt(first[2], 10) : 1;
  const items: { lines: string[] }[] = [];
  let i = start;
  let lastBlank = false;

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      lastBlank = true;
      i++;
      continue;
    }
    const m = LIST_ITEM.exec(line);
    const indent = indentOf(line);
    if (m && indent <= baseIndent + 1) {
      if (/\d/.test(m[2]) !== ordered) break; // a different kind of list
      items.push({ lines: [m[3] ?? ''] });
      lastBlank = false;
      i++;
      continue;
    }
    const current = items[items.length - 1];
    if (indent > baseIndent) {
      // Belongs to the current item (a nested list, or more of its text).
      if (lastBlank) current.lines.push('');
      current.lines.push(line.slice(Math.min(indent, baseIndent + 2)));
      lastBlank = false;
      i++;
      continue;
    }
    if (!lastBlank && !interrupts(lines, i)) {
      // Lazy continuation of the item's paragraph.
      current.lines.push(line.trim());
      i++;
      continue;
    }
    break;
  }
  // Leave trailing blank lines to the caller.
  while (i > start && isBlank(lines[i - 1] ?? 'x')) i--;

  return {
    block: {
      type: 'list',
      ordered,
      start: startNumber,
      items: items.map(({ lines: itemLines }) => {
        let checked: boolean | null = null;
        const task = /^\[([ xX])\](?:[ \t]+|$)/.exec(itemLines[0]);
        if (task) {
          checked = task[1] !== ' ';
          itemLines[0] = itemLines[0].slice(task[0].length);
        }
        return { checked, blocks: parseBlocks(itemLines) };
      }),
    },
    next: Math.max(i, start + 1),
  };
}

// ---------------------------------------------------------------------------
// Inlines

const URL_RE = /^https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"*_~\]]/;
const PUNCT = /[!-/:-@[-`{-~]/;
const isWordChar = (ch: string | undefined) => !!ch && /[\p{L}\p{N}]/u.test(ch);

/** Parses inline Markdown. Unmatched markers stay as literal text. */
export function parseInline(src: string): MdInline[] {
  const out: MdInline[] = [];
  let text = '';
  const flush = () => {
    if (text) out.push({ type: 'text', text });
    text = '';
  };
  const push = (node: MdInline) => {
    flush();
    out.push(node);
  };

  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    const rest = src.slice(i);

    if (ch === '\n') {
      push({ type: 'break' });
      i++;
      continue;
    }

    if (ch === '\\') {
      const next = src[i + 1];
      if (next === '(' || next === '[') {
        const close = next === '(' ? '\\)' : '\\]';
        const end = src.indexOf(close, i + 2);
        if (end !== -1) {
          push({ type: 'math', tex: src.slice(i + 2, end).trim() });
          i = end + 2;
          continue;
        }
      }
      if (next !== undefined && PUNCT.test(next)) {
        text += next;
        i += 2;
        continue;
      }
      text += ch;
      i++;
      continue;
    }

    if (ch === '`') {
      const run = /^`+/.exec(rest)![0];
      const end = src.indexOf(run, i + run.length);
      if (end !== -1 && src[end + run.length] !== '`') {
        const code = src.slice(i + run.length, end);
        push({ type: 'code', text: code.length > 2 && code.startsWith(' ') && code.endsWith(' ') ? code.slice(1, -1) : code });
        i = end + run.length;
        continue;
      }
      text += run;
      i += run.length;
      continue;
    }

    if (ch === '$') {
      const math = inlineMath(src, i);
      if (math) {
        push({ type: 'math', tex: math.tex });
        i = math.end;
        continue;
      }
      text += ch;
      i++;
      continue;
    }

    if (ch === '!' && src[i + 1] === '[') {
      const link = linkAt(src, i + 1);
      if (link) {
        push({ type: 'link', url: link.url, children: link.children.length ? link.children : [{ type: 'text', text: link.url }] });
        i = link.end;
        continue;
      }
    }

    if (ch === '[') {
      const link = linkAt(src, i);
      if (link) {
        push({ type: 'link', url: link.url, children: link.children });
        i = link.end;
        continue;
      }
    }

    if (ch === '<') {
      const auto = /^<((?:https?:\/\/|mailto:)[^\s>]+)>/.exec(rest);
      if (auto) {
        push({ type: 'link', url: auto[1], children: [{ type: 'text', text: auto[1].replace(/^mailto:/, '') }] });
        i += auto[0].length;
        continue;
      }
    }

    if ((ch === 'h' || ch === 'H') && !isWordChar(src[i - 1])) {
      const url = URL_RE.exec(rest);
      if (url) {
        push({ type: 'link', url: url[0], children: [{ type: 'text', text: url[0] }] });
        i += url[0].length;
        continue;
      }
    }

    if (ch === '*' || ch === '_' || ch === '~') {
      const span = emphasisAt(src, i);
      if (span) {
        push(span.node);
        i = span.end;
        continue;
      }
      const run = new RegExp(`^\\${ch}+`).exec(rest)![0];
      text += run;
      i += run.length;
      continue;
    }

    text += ch;
    i++;
  }
  flush();
  return out;
}

function inlineMath(src: string, i: number): { tex: string; end: number } | null {
  if (src[i + 1] === '$') {
    const end = src.indexOf('$$', i + 2);
    if (end === -1 || end === i + 2) return null;
    return { tex: src.slice(i + 2, end).trim(), end: end + 2 };
  }
  // `$x$`: no space just inside either `$`, and no digit right after the
  // closing one, so "$5 and $10" stays money.
  const after = src[i + 1];
  if (after === undefined || /\s/.test(after)) return null;
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j];
    if (c === '\n') return null;
    if (c === '\\') {
      j++;
      continue;
    }
    if (c === '$') {
      if (/\s/.test(src[j - 1]) || /\d/.test(src[j + 1] ?? '')) return null;
      const tex = src.slice(i + 1, j);
      // "$5" … "$" with only a number between is money, not maths.
      if (/^[\d.,]+$/.test(tex) && /\d/.test(src[j + 1] ?? '')) return null;
      return { tex, end: j + 1 };
    }
  }
  return null;
}

function linkAt(src: string, i: number): { url: string; children: MdInline[]; end: number } | null {
  // Find the matching `]`, allowing nested brackets.
  let depth = 0;
  let close = -1;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '\\') {
      j++;
      continue;
    }
    if (c === '\n') return null;
    if (c === '[') depth++;
    else if (c === ']' && --depth === 0) {
      close = j;
      break;
    }
  }
  if (close === -1 || src[close + 1] !== '(') return null;
  const end = src.indexOf(')', close + 2);
  if (end === -1) return null;
  const target = src.slice(close + 2, end).trim().split(/\s+/)[0].replace(/^<|>$/g, '');
  if (!target || /\s/.test(target)) return null;
  return { url: target, children: parseInline(src.slice(i + 1, close)), end: end + 1 };
}

function emphasisAt(src: string, i: number): { node: MdInline; end: number } | null {
  const ch = src[i];
  const run = new RegExp(`^\\${ch}+`).exec(src.slice(i))![0].length;
  const after = src[i + run];
  if (after === undefined || /\s/.test(after)) return null;
  // `_` only opens at a word start (snake_case stays as is).
  if (ch === '_' && isWordChar(src[i - 1])) return null;

  if (ch === '~') {
    if (run !== 2) return null;
    const end = findCloser(src, i + 2, '~~', ch);
    if (end === -1) return null;
    return { node: { type: 'strike', children: parseInline(src.slice(i + 2, end)) }, end: end + 2 };
  }

  const size = run >= 3 ? 3 : run;
  if (size === 3) {
    const marker = ch.repeat(3);
    const end = findCloser(src, i + 3, marker, ch);
    if (end !== -1) {
      return {
        node: { type: 'strong', children: [{ type: 'em', children: parseInline(src.slice(i + 3, end)) }] },
        end: end + 3,
      };
    }
  }
  if (size >= 2) {
    const marker = ch.repeat(2);
    const end = findCloser(src, i + 2, marker, ch);
    if (end !== -1) return { node: { type: 'strong', children: parseInline(src.slice(i + 2, end)) }, end: end + 2 };
  }
  if (run === 1 || size === 3) {
    const end = findCloser(src, i + 1, ch, ch);
    if (end !== -1) return { node: { type: 'em', children: parseInline(src.slice(i + 1, end)) }, end: end + 1 };
  }
  return null;
}

/** Index of the closing `marker` after `from`, skipping code spans, or -1. */
function findCloser(src: string, from: number, marker: string, ch: string): number {
  for (let j = from; j < src.length; j++) {
    const c = src[j];
    if (c === '\\') {
      j++;
      continue;
    }
    if (c === '`') {
      const run = /^`+/.exec(src.slice(j))![0];
      const end = src.indexOf(run, j + run.length);
      if (end !== -1) {
        j = end + run.length - 1;
        continue;
      }
    }
    if (c === '\n' && src[j + 1] === '\n') return -1;
    if (!src.startsWith(marker, j)) continue;
    const runLen = new RegExp(`^\\${ch}+`).exec(src.slice(j))![0].length;
    if (/\s/.test(src[j - 1] ?? ' ')) {
      j += runLen - 1;
      continue;
    }
    // A single `*` closer must not be half of a `**`.
    if (marker.length === 1 && runLen === 2) {
      j += 1;
      continue;
    }
    if (ch === '_' && isWordChar(src[j + marker.length])) continue;
    // With a longer run (`**a***`), close on its last characters.
    return j + (runLen > marker.length && marker.length < 3 ? runLen - marker.length : 0);
  }
  return -1;
}

/** The plain text of some inlines. */
export function inlineText(nodes: MdInline[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return n.text;
        case 'code':
          return n.text;
        case 'math':
          return n.tex;
        case 'break':
          return '\n';
        default:
          return inlineText(n.children);
      }
    })
    .join('');
}
