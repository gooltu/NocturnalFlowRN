import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextStyle } from 'react-native';
import { typography, useThemeColors } from '../../../../theme';
import { subTestID } from '../../../../utils';
import { bubbleSkin } from '../bubbleTheme';
import { CollapsibleTextOptions, MessageDirection, TextLink } from '../types';

/** Default preview length, in characters, for a collapsed long message. */
export const LONG_TEXT_COLLAPSED_LENGTH = 600;
/** Default preview length, in lines, for a collapsed long message. */
export const LONG_TEXT_COLLAPSED_LINES = 12;
/** A message only collapses when it runs this much past the preview length,
 * so "Show more" never reveals just a few words. */
const COLLAPSE_SLACK = 1.25;
/** How far back from the cut to look for a space, so the preview ends on a
 * whole word. */
const WORD_BOUNDARY_WINDOW = 40;

/** The collapsed preview of `text`, or `null` when `text` is short enough to
 * show whole. Counted in characters and line breaks rather than measured
 * rendered lines, so it's the same on iOS, Android and in tests, and the
 * bubble doesn't jump after its first layout. */
export function collapsedTextPreview(
  text: string,
  maxLength: number = LONG_TEXT_COLLAPSED_LENGTH,
  maxLines: number = LONG_TEXT_COLLAPSED_LINES,
): string | null {
  let lineCut = text.length;
  let lines = 1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n' && ++lines > maxLines) {
      lineCut = i;
      break;
    }
  }
  const tooManyLines = lineCut < text.length;
  const tooLong = text.length > maxLength * COLLAPSE_SLACK;
  if (!tooManyLines && !tooLong) return null;

  let end = Math.min(lineCut, maxLength);
  if (end === maxLength && end < lineCut) {
    const space = text.lastIndexOf(' ', end);
    if (space > end - WORD_BOUNDARY_WINDOW) end = space;
  }
  // Don't split an emoji (or any other surrogate pair) in half.
  const code = text.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;

  return `${text.slice(0, end).trimEnd()}…`;
}

/** One piece of rendered text: plain, or the `index`-th link (its index in
 * the caller's `links`, kept for stable test IDs). */
type TextPiece = { text: string; link?: TextLink; index?: number };

/** Splits the first `visibleLength` characters of `text` into plain and
 * link pieces. Links that are out of range, empty or overlap an earlier one
 * are skipped; a link crossing `visibleLength` is cut there. Returns `null`
 * when no link is visible, so the caller renders plain text as before. */
export function splitTextLinks(
  text: string,
  links: TextLink[] | undefined,
  visibleLength: number = text.length,
): TextPiece[] | null {
  if (!links || links.length === 0) return null;
  const limit = Math.min(visibleLength, text.length);
  const pieces: TextPiece[] = [];
  let cursor = 0;
  links.forEach((link, index) => {
    if (!Number.isInteger(link.start) || !Number.isInteger(link.end)) return;
    const start = link.start;
    const end = Math.min(link.end, limit);
    if (start < cursor || start >= end) return;
    if (start > cursor) pieces.push({ text: text.slice(cursor, start) });
    pieces.push({ text: text.slice(start, end), link, index });
    cursor = end;
  });
  if (!pieces.some((piece) => piece.link)) return null;
  if (cursor < limit) pieces.push({ text: text.slice(cursor, limit) });
  return pieces;
}

export interface CollapsibleTextProps extends CollapsibleTextOptions {
  direction: MessageDirection;
  text: string;
  /** Type style for the text; colour comes from the bubble skin. */
  textStyle: TextStyle;
  /** Screen-reader hint on the "Show more" link. */
  expandHint: string;
  /** E2E ID, derived by the parent bubble. The "Show more" link is
   * `<testID>.more`. */
  testID?: string;
}

/** Bubble text that collapses when long: a preview plus a "Show more" link
 * that expands to the whole text; there is no collapse back, same as other
 * chat apps. Shared by message text and media captions so both collapse
 * the same way. The expanded state lives here, i.e. in the bubble. The link
 * is its own `Pressable`, so tapping it never reaches the bubble's
 * `onPress`/`onLongPress`. */
export function CollapsibleText({
  direction,
  text,
  textStyle,
  expandHint,
  collapsedLength,
  collapsedLines,
  defaultExpanded,
  onExpand,
  links,
  onPressLink,
  onLongPressLink,
  testID,
}: CollapsibleTextProps) {
  const colors = useThemeColors();
  const skin = bubbleSkin(colors, direction);

  const preview = useMemo(
    () => collapsedTextPreview(text, collapsedLength, collapsedLines),
    [text, collapsedLength, collapsedLines],
  );
  const [expanded, setExpanded] = useState(!!defaultExpanded);
  const collapsed = preview !== null && !expanded;
  // The preview is a prefix of `text` plus "…", so links index into it the
  // same way, up to its last real character.
  const visibleLength = collapsed ? preview.length - 1 : text.length;
  const pieces = useMemo(() => splitTextLinks(text, links, visibleLength), [text, links, visibleLength]);

  const body = (
    <Text testID={testID} style={[textStyle, { color: skin.text }]}>
      {pieces
        ? pieces.map((piece, i) =>
            piece.link ? (
              <Text
                key={i}
                testID={subTestID(testID, 'link', piece.index!)}
                accessibilityRole="link"
                style={[styles.link, { color: skin.link }]}
                onPress={onPressLink && (() => onPressLink(piece.link!))}
                onLongPress={onLongPressLink && (() => onLongPressLink(piece.link!))}
              >
                {piece.text}
              </Text>
            ) : (
              piece.text
            ),
          )
        : collapsed
          ? preview
          : text}
      {pieces && collapsed ? '…' : null}
    </Text>
  );
  if (!collapsed) return body;

  return (
    <>
      {body}
      <Pressable
        testID={subTestID(testID, 'more')}
        accessibilityRole="button"
        accessibilityLabel="Show more"
        accessibilityHint={expandHint}
        hitSlop={MORE_HIT_SLOP}
        onPress={() => {
          setExpanded(true);
          onExpand?.();
        }}
        style={styles.more}
      >
        <Text style={[typography.labelLg, { color: skin.link }]}>Show more</Text>
      </Pressable>
    </>
  );
}

/** labelLg is 16pt tall; this brings the target to the 44pt minimum. */
const MORE_HIT_SLOP = { top: 14, bottom: 14, left: 8, right: 8 };

const styles = StyleSheet.create({
  // The parent column's gap already spaces this from the text and the meta.
  more: {
    alignSelf: 'flex-start',
  },
  link: {
    textDecorationLine: 'underline',
  },
});
