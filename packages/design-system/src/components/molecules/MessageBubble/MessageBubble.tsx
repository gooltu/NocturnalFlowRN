import React, { useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { subTestID } from '../../../utils';
import { states, useThemeColors, useStyles, ThemeColors } from '../../../theme';
import {
  bubbleSkin,
  MARKDOWN_BUBBLE_WIDTH_FRACTION,
  MEDIA_BUBBLE_WIDTH_FRACTION,
  TEXT_BUBBLE_MAX_WIDTH_FRACTION,
} from './bubbleTheme';
import { hasWideBlocks, parseMarkdown } from '../MarkdownMessage/parseMarkdown';
import { MessageContent } from './parts/MessageContent';
import { MessageMeta } from './parts/MessageMeta';
import { QuoteBlock } from './parts/QuoteBlock';
import { SenderName } from './parts/SenderName';
import { SwipeToReply } from './parts/SwipeToReply';
import { MessageBubbleProps, MessageContent as MessageContentModel } from './types';

/** Content kinds whose media is full-bleed, so the bubble takes a definite
 * width (for `aspectRatio` to resolve) rather than merely capping. */
const MEDIA_KINDS: ReadonlySet<MessageContentModel['kind']> = new Set([
  'image',
  'imageGroup',
  'textImage',
  'gif',
  'video',
  'location',
  'link',
]);

/** One message bubble for every content type and layout state in the design
 * system. `direction` picks the side, fill, text colour and corners;
 * `context` adds the sender header on incoming group messages. Neither context
 * renders an avatar — identity comes from the screen Header.
 *
 * Every content kind, including stickers, renders through `MessageContent`;
 * stickers are the one kind with no bubble fill (art plus a timestamp,
 * aligned to the message's own side), which `bubbleStyle` below accounts for
 * by conditionally dropping the fill/corners rather than a separate layout.
 *
 * This is the code counterpart to the 45 `Component / Bubble / *` symbols on
 * the canvas (15 content types × 3 states), collapsed to one component with
 * props instead of 45 baked permutations. */
export function MessageBubble({
  direction,
  context = 'direct',
  senderName,
  content,
  replyTo,
  timestamp,
  status,
  onPress,
  onLongPress,
  onSwipeReply,
  style,
  testID,
}: MessageBubbleProps) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const skin = bubbleSkin(colors, direction);
  const { width: windowWidth } = useWindowDimensions();
  const isOutgoing = direction === 'outgoing';
  const showHeader = direction === 'incoming' && context === 'group' && !!senderName;

  const meta = { direction, timestamp, status } as const;

  const alignSelf: 'flex-end' | 'flex-start' = isOutgoing ? 'flex-end' : 'flex-start';

  const isMedia = MEDIA_KINDS.has(content.kind);
  const isSticker = content.kind === 'sticker';
  const markdownText = content.kind === 'markdown' ? content.text : null;
  const isWideMarkdown = useMemo(
    () => markdownText !== null && hasWideBlocks(parseMarkdown(markdownText)),
    [markdownText],
  );
  // Plain Markdown (paragraphs, lists) sizes like text; wide Markdown takes
  // a definite width like media.
  const isText = content.kind === 'text' || (markdownText !== null && !isWideMarkdown);

  const wrap = (element: React.ReactNode) =>
    onSwipeReply ? (
      <SwipeToReply direction={direction} onReply={onSwipeReply} stretch={isText}>
        {element}
      </SwipeToReply>
    ) : (
      element
    );

  const inner = (
    <MessageContent
      direction={direction}
      content={content}
      meta={meta}
      header={showHeader ? <SenderName name={senderName!} testID={subTestID(testID, 'sender')} /> : undefined}
      quote={replyTo ? <QuoteBlock direction={direction} quote={replyTo} testID={subTestID(testID, 'quote')} /> : undefined}
      senderName={senderName}
      testID={testID}
    />
  );

  const bubbleStyle = [
    styles.bubble,
    // Stickers render with no container fill — art plus a timestamp, not a
    // coloured/rounded box — so the shell's fill and corners are conditional
    // on content kind rather than a separate code path.
    !isSticker && skin.corners,
    !isSticker && { backgroundColor: skin.fill },
    isMedia && { width: windowWidth * MEDIA_BUBBLE_WIDTH_FRACTION },
    (isWideMarkdown || content.kind === 'aiDocument') && { width: windowWidth * MARKDOWN_BUBBLE_WIDTH_FRACTION },
    // Text bubbles are positioned by the width-limiter row below instead —
    // this own alignSelf would just fight that row's flex-shrink squeeze.
    !isText && { alignSelf },
    style,
  ];

  const bubbleElement =
    !onPress && !onLongPress ? (
      <View testID={testID} style={bubbleStyle}>{inner}</View>
    ) : (
      <Pressable
        testID={testID}
        onPress={onPress}
        onLongPress={onLongPress}
        style={({ pressed }) => [...bubbleStyle, pressed && { opacity: states.pressedOpacity }]}
      >
        {inner}
      </Pressable>
    );

  const wrapped = wrap(bubbleElement);

  if (!isText) {
    return wrapped;
  }

  // Caps a text bubble at ~75% of its row's width using only flexbox: the
  // filler reserves at least 25% (flexShrink: 0 pins it there), so the
  // content cell's flexShrink: 1 only has the remaining ≤75% to work with —
  // shrinking below its natural size when content would exceed that, and
  // doing nothing (staying at its smaller natural size) otherwise. No
  // percentage minWidth/maxWidth in this mechanism: those need every
  // ancestor to have a definite width. The one cap is in pixels, from the
  // window (`TEXT_BUBBLE_MAX_WIDTH_FRACTION`): a backstop for when the row
  // itself gets no definite width (a shrink-wrapped parent), where the 25%
  // filler resolves to nothing and wrapping text would otherwise take the
  // parent's full width. With a definite row it never binds, since 75% of
  // the row is at most 75% of the window.
  return (
    <View style={styles.widthLimiterRow}>
      {isOutgoing && <View style={styles.widthLimiterFiller} />}
      <View style={[styles.widthLimiterContent, { maxWidth: windowWidth * TEXT_BUBBLE_MAX_WIDTH_FRACTION }]}>
        {wrapped}
      </View>
      {!isOutgoing && <View style={styles.widthLimiterFiller} />}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  bubble: {
    overflow: 'hidden',
  },
  widthLimiterRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
  },
  widthLimiterFiller: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: '25%',
  },
  widthLimiterContent: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
  },
});
