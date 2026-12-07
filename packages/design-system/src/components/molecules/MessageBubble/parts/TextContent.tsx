import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { typography, useThemeColors } from '../../../../theme';
import { subTestID } from '../../../../utils';
import { bubbleSkin } from '../bubbleTheme';
import { MessageDirection, TextMessageContent } from '../types';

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

export interface TextContentProps {
  direction: MessageDirection;
  content: TextMessageContent;
  /** E2E ID, derived by the parent bubble. The "Show more" link is
   * `<testID>.more`. */
  testID?: string;
}

/** Message body text. Long messages (see `TextMessageContent.collapsedLength`)
 * render as a preview plus a "Show more" link that expands to the whole
 * message; there is no collapse back, same as other chat apps. */
export function TextContent({ direction, content, testID }: TextContentProps) {
  const colors = useThemeColors();
  const skin = bubbleSkin(colors, direction);
  const { text, collapsedLength, collapsedLines, defaultExpanded, onExpand } = content;

  const preview = useMemo(
    () => collapsedTextPreview(text, collapsedLength, collapsedLines),
    [text, collapsedLength, collapsedLines],
  );
  const [expanded, setExpanded] = useState(!!defaultExpanded);
  const collapsed = preview !== null && !expanded;

  const body = (
    <Text testID={testID} style={[typography.bodyLg, { color: skin.text }]}>
      {collapsed ? preview : text}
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
        accessibilityHint="Shows the whole message"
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
});
