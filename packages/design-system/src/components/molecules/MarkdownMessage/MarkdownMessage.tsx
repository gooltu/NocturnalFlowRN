import React, { useMemo } from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import { Square, SquareCheck } from 'lucide-react-native';
import { fontFamilies, iconTokens, radius, spacing, typography, useStyles, useThemeColors, ThemeColors } from '../../../theme';
import { subTestID } from '../../../utils';
import { latexToReadable } from '../../../utils/latex';
import { Callout } from '../Callout';
import { CodeBlock } from '../CodeBlock';
import { DataTable } from '../DataTable';
import { MathBlock } from '../MathBlock';
import { SimpleBarChart } from '../SimpleBarChart';
import { StatGrid } from '../StatGrid';
import { MdBlock, MdInline, inlineText, parseInline, parseMarkdown } from './parseMarkdown';

/** What the text sits on: an incoming or outgoing bubble (colours follow the
 * bubble), or a plain surface such as a sheet or card. */
export type MarkdownTone = 'incoming' | 'outgoing' | 'surface';

export interface MarkdownMessageProps {
  /** Markdown source. May be half-written (still streaming); it never throws. */
  text: string;
  /** Defaults to `'surface'`. */
  tone?: MarkdownTone;
  /** Called with a link's address. Without it, links show but do nothing. */
  onLinkPress?: (url: string) => void;
  /** Shows a Copy button on code blocks. The package has no clipboard: pass
   * e.g. `expo-clipboard`'s `setStringAsync`. */
  onCopyCode?: (code: string) => void;
  /** Lets the reader select text in paragraphs, headings and list items. */
  selectable?: boolean;
  /** Stable ID for E2E tools, set on the root. Rich blocks derive
   * `.code.<i>`, `.table.<i>`, `.math.<i>`, `.stats.<i>`, `.chart.<i>` and
   * `.callout.<i>`, counted per kind in reading order. */
  testID?: string;
}

interface Palette {
  text: string;
  muted: string;
  link: string;
  codeText: string;
  codeFill: string;
  rule: string;
}

function paletteFor(colors: ThemeColors, tone: MarkdownTone): Palette {
  if (tone === 'outgoing') {
    return {
      text: colors.onPrimaryContainer,
      muted: colors.onPrimaryContainer,
      link: colors.onPrimaryContainer,
      codeText: colors.onSurface,
      codeFill: colors.surfaceContainerLowest,
      rule: colors.onPrimaryContainer,
    };
  }
  return {
    text: colors.onSurface,
    muted: colors.onSurfaceVariant,
    link: colors.primary,
    codeText: colors.onSurface,
    codeFill: tone === 'incoming' ? colors.surfaceContainerHighest : colors.surfaceContainerLowest,
    rule: colors.outlineVariant,
  };
}

interface RenderContext {
  palette: Palette;
  /** Palette for text drawn on a card (callout, table cell). */
  cardPalette: Palette;
  styles: ReturnType<typeof makeStyles>;
  colors: ThemeColors;
  onLinkPress?: (url: string) => void;
  onCopyCode?: (code: string) => void;
  selectable: boolean;
  testID?: string;
  counters: Record<string, number>;
  depth: number;
}

/** Renders a chat answer written in Markdown: paragraphs with **bold**,
 * *italic*, `code`, links and inline maths; headings; nested and task lists;
 * quotes; callouts (`> [!TIP]`); code blocks (`CodeBlock`); tables
 * (`DataTable`, plus a `SimpleBarChart` for a label-and-number table); maths
 * (`MathBlock`); ```` ```stats ```` (`StatGrid`) and ```` ```chart ````
 * (`SimpleBarChart`) fences; and rules.
 *
 * Built for streaming: render it on every new piece of text. Unfinished
 * Markdown shows as far as it has arrived, and nothing throws. Use it inside
 * a `MessageBubble` through `content.kind: 'markdown'`, or on its own in a
 * sheet or card with `tone="surface"`. */
export function MarkdownMessage({
  text,
  tone = 'surface',
  onLinkPress,
  onCopyCode,
  selectable = false,
  testID,
}: MarkdownMessageProps) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const ctx: RenderContext = {
    palette: paletteFor(colors, tone),
    cardPalette: paletteFor(colors, 'surface'),
    styles,
    colors,
    onLinkPress,
    onCopyCode,
    selectable,
    testID,
    counters: {},
    depth: 0,
  };
  return (
    <View testID={testID} style={styles.root}>
      {renderBlocks(blocks, ctx)}
    </View>
  );
}

function nextId(ctx: RenderContext, kind: string): string | undefined {
  const n = ctx.counters[kind] ?? 0;
  ctx.counters[kind] = n + 1;
  return subTestID(ctx.testID, kind, n);
}

function renderBlocks(blocks: MdBlock[], ctx: RenderContext): React.ReactNode[] {
  return blocks.map((block, i) => <React.Fragment key={i}>{renderBlock(block, ctx)}</React.Fragment>);
}

const BULLETS = ['•', '◦', '▪'];

function headingStyle(level: number): TextStyle {
  if (level === 1) return typography.headlineMd;
  if (level === 2) return { ...typography.bodyLg, fontFamily: fontFamilies.jakartaBold };
  if (level === 3) return { ...typography.bodyLg, fontFamily: fontFamilies.interSemiBold };
  return { ...typography.bodyMd, fontFamily: fontFamilies.interSemiBold };
}

function renderBlock(block: MdBlock, ctx: RenderContext): React.ReactNode {
  const { styles, palette } = ctx;
  switch (block.type) {
    case 'paragraph':
      return (
        <Text style={[styles.body, { color: palette.text }]} selectable={ctx.selectable}>
          {renderInlines(block.inlines, ctx)}
        </Text>
      );

    case 'heading':
      return (
        <Text
          accessibilityRole="header"
          style={[headingStyle(block.level), { color: palette.text }, styles.heading]}
          selectable={ctx.selectable}
        >
          {renderInlines(block.inlines, ctx)}
        </Text>
      );

    case 'rule':
      return <View style={[styles.rule, { backgroundColor: palette.rule }]} />;

    case 'list': {
      const inner = { ...ctx, depth: ctx.depth + 1 };
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.item}>
              <View style={styles.markerBox}>
                {item.checked !== null ? (
                  <View style={styles.checkbox} accessible accessibilityLabel={item.checked ? 'Done' : 'Not done'}>
                    {React.createElement(item.checked ? SquareCheck : Square, {
                      size: iconTokens.sizeSm,
                      strokeWidth: iconTokens.strokeWidth,
                      color: item.checked ? ctx.colors.primary : palette.muted,
                    })}
                  </View>
                ) : (
                  <Text style={[styles.body, { color: palette.muted }]}>
                    {block.ordered ? `${block.start + i}.` : BULLETS[ctx.depth % BULLETS.length]}
                  </Text>
                )}
              </View>
              <View style={styles.itemBody}>{renderBlocks(item.blocks, inner)}</View>
            </View>
          ))}
        </View>
      );
    }

    case 'quote':
      return (
        <View style={[styles.quote, { borderLeftColor: palette.rule }]}>
          {renderBlocks(block.blocks, { ...ctx, palette: { ...palette, text: palette.muted } })}
        </View>
      );

    case 'callout':
      return (
        <Callout testID={nextId(ctx, 'callout')} variant={block.variant} title={block.title ?? undefined}>
          {block.blocks.length ? (
            <View style={styles.root}>{renderBlocks(block.blocks, { ...ctx, palette: ctx.cardPalette })}</View>
          ) : null}
        </Callout>
      );

    case 'code':
      return (
        <CodeBlock
          testID={nextId(ctx, 'code')}
          code={block.code}
          language={block.lang || undefined}
          open={block.open}
          onCopy={ctx.onCopyCode}
        />
      );

    case 'math':
      return <MathBlock testID={nextId(ctx, 'math')} tex={block.tex} />;

    case 'table': {
      const cellCtx = { ...ctx, palette: ctx.cardPalette };
      const id = nextId(ctx, 'table');
      return (
        <View style={styles.root}>
          <DataTable
            testID={id}
            columns={block.header.map((h, c) => ({ title: inlineText(parseInline(h)), align: block.align[c] ?? undefined }))}
            rows={block.rows}
            renderCell={(cell) => renderInlines(parseInline(cell), cellCtx)}
          />
          {block.chart ? <SimpleBarChart testID={subTestID(id, 'chart')} bars={block.chart} /> : null}
        </View>
      );
    }

    case 'stats':
      return <StatGrid testID={nextId(ctx, 'stats')} items={block.items} />;

    case 'chart':
      return <SimpleBarChart testID={nextId(ctx, 'chart')} title={block.title ?? undefined} bars={block.bars} />;
  }
}

function renderInlines(nodes: MdInline[], ctx: RenderContext): React.ReactNode[] {
  const { styles, palette } = ctx;
  return nodes.map((node, i) => {
    switch (node.type) {
      case 'text':
        return node.text;
      case 'break':
        return '\n';
      case 'strong':
        return (
          <Text key={i} style={styles.strong}>
            {renderInlines(node.children, ctx)}
          </Text>
        );
      case 'em':
        return (
          <Text key={i} style={styles.em}>
            {renderInlines(node.children, ctx)}
          </Text>
        );
      case 'strike':
        return (
          <Text key={i} style={styles.strike}>
            {renderInlines(node.children, ctx)}
          </Text>
        );
      case 'code':
        // Nested Text can't take padding; thin spaces give the fill room.
        return (
          <Text key={i} style={[styles.inlineCode, { color: palette.codeText, backgroundColor: palette.codeFill }]}>
            {`\u2009${node.text}\u2009`}
          </Text>
        );
      case 'math':
        return (
          <Text key={i} style={styles.inlineMath}>
            {latexToReadable(node.tex)}
          </Text>
        );
      case 'link': {
        const press = ctx.onLinkPress;
        return (
          <Text
            key={i}
            accessibilityRole="link"
            style={[styles.link, { color: palette.link }]}
            onPress={press ? () => press(node.url) : undefined}
          >
            {renderInlines(node.children, ctx)}
          </Text>
        );
      }
    }
  });
}

const makeStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    root: { alignSelf: 'stretch', gap: spacing.sm },
    body: { ...typography.bodyLg },
    heading: { marginTop: spacing.xs },
    strong: { fontFamily: fontFamilies.interSemiBold },
    em: { fontStyle: 'italic' },
    strike: { textDecorationLine: 'line-through' },
    inlineCode: { ...typography.code, fontSize: typography.bodyMd.fontSize, lineHeight: undefined, borderRadius: radius.sm },
    inlineMath: { fontFamily: fontFamilies.interMedium },
    link: { textDecorationLine: 'underline' },
    rule: { alignSelf: 'stretch', height: StyleSheet.hairlineWidth, marginVertical: spacing.xs },
    list: { gap: spacing.xs },
    item: { flexDirection: 'row', gap: spacing.sm },
    markerBox: { minWidth: spacing.md, alignItems: 'flex-end' },
    // Centres a 16pt checkbox on the 24pt first line.
    checkbox: { paddingTop: spacing.xs },
    itemBody: { flex: 1, gap: spacing.xs },
    quote: { borderLeftWidth: 3, paddingLeft: spacing.sm + 2, gap: spacing.xs },
  });
