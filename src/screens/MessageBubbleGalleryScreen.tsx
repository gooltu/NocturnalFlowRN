import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  radius,
  spacing,
  states,
  typography,
  useStyles,
  useTheme,
  ThemeColors,
  DeliveryState,
  MessageBubble,
  MessageContent,
  AiDocumentMessageContent,
  MessageContext,
  MessageDirection,
  QuotedContent,
} from '@nocturnalflow/design-system';

const img = (seed: string) => ({ uri: `https://picsum.photos/seed/${seed}/600/450` });
const sticker = require('../../assets/jewelbox.png');

const STATES: { direction: MessageDirection; context: MessageContext; label: string }[] = [
  { direction: 'outgoing', context: 'direct', label: 'Outgoing' },
  { direction: 'incoming', context: 'direct', label: 'Incoming' },
  { direction: 'incoming', context: 'group', label: 'Group' },
];

/** Body content for each of the 15 types. Reply types return text content plus
 * a `replyTo`; the rest return plain content. */
const TYPES: {
  n: number;
  title: string;
  content: (d: MessageDirection) => MessageContent;
  replyTo?: QuotedContent;
}[] = [
  { n: 1, title: 'Text', content: (d) => ({ kind: 'text', text: d === 'outgoing' ? 'On my way ✦ booked the corner table so we can actually hear each other.' : 'Are we still on for tonight?' }) },
  { n: 2, title: 'Single Image', content: () => ({ kind: 'image', source: img('rooftop') }) },
  { n: 3, title: 'Image Group', content: () => ({ kind: 'imageGroup', sources: [img('a'), img('b'), img('c'), img('d'), img('e'), img('f'), img('g')] }) },
  { n: 4, title: 'Text + Image', content: (d) => ({ kind: 'textImage', source: img('mugs'), caption: d === 'outgoing' ? 'Found the mugs you wanted.' : 'Rooftop, just before the rain.' }) },
  { n: 5, title: 'Sticker', content: () => ({ kind: 'sticker', source: sticker, size: 120 }) },
  { n: 6, title: 'GIF', content: () => ({ kind: 'gif', source: img('lights') }) },
  { n: 7, title: 'Video', content: () => ({ kind: 'video', thumbnail: img('concert'), duration: '0:42' }) },
  { n: 8, title: 'Voice Note', content: () => ({ kind: 'voice', duration: '0:14' }) },
  { n: 9, title: 'Reply · Text', content: () => ({ kind: 'text', text: 'Got it — the warm ramp reads much better at night.' }), replyTo: { kind: 'text', snippet: 'New palette is in the shared folder' } },
  { n: 10, title: 'Reply · Image', content: () => ({ kind: 'text', text: 'That light is unreal. Send me the full res?' }), replyTo: { kind: 'image', thumbnail: img('rooftop') } },
  { n: 11, title: 'Reply · Video', content: () => ({ kind: 'text', text: 'The drop at 0:19 is the one.' }), replyTo: { kind: 'video', thumbnail: img('concert'), duration: '0:42' } },
  { n: 12, title: 'Reply · Sticker', content: () => ({ kind: 'text', text: 'Same energy, honestly.' }), replyTo: { kind: 'sticker', source: sticker } },
  { n: 13, title: 'Reply · GIF', content: () => ({ kind: 'text', text: 'Sending this to the group immediately.' }), replyTo: { kind: 'gif', thumbnail: img('lights') } },
  { n: 14, title: 'Reply · Image Group', content: () => ({ kind: 'text', text: "The third one — that's the cover." }), replyTo: { kind: 'imageGroup', thumbnails: [img('a'), img('b'), img('c'), img('d')], count: 4 } },
  { n: 15, title: 'Reply · Voice Note', content: () => ({ kind: 'text', text: 'Heard it — booking the table now.' }), replyTo: { kind: 'voice', duration: '0:14' } },
  { n: 16, title: 'Long Text (Show more)', content: () => ({ kind: 'text', text: LONG_TEXT }) },
  { n: 17, title: 'Markdown', content: () => ({ kind: 'markdown', text: MARKDOWN_SHORT }) },
  { n: 18, title: 'Markdown · Rich (AI answer)', content: () => ({ kind: 'markdown', text: MARKDOWN_RICH, onCopyCode: () => {} }) },
  { n: 19, title: 'AI Document', content: (d) => aiDoc(d, { status: 'done', sections: 6, charts: 3, readMinutes: 4, answers: 2 }) },
  { n: 20, title: 'AI Document · Writing', content: (d) => aiDoc(d, { status: 'writing', progress: { section: 3, of: 6 } }) },
  { n: 21, title: 'AI Document · Unfinished', content: (d) => aiDoc(d, { status: 'partial', sections: 2, answers: 2 }) },
  { n: 22, title: 'AI Document · Failed', content: (d) => aiDoc(d, { status: 'failed', onRetry: () => {} }) },
  { n: 23, title: 'AI Document · Expired', content: (d) => aiDoc(d, { status: 'expired' }) },
  { n: 24, title: 'Reply · AI Document', content: () => ({ kind: 'text', text: 'Read it, the chart on page 2 is great.' }), replyTo: { kind: 'aiDocument', title: 'Six Largest Cities of India' } },
  { n: 25, title: 'Album · Photos + Videos', content: () => ({ kind: 'imageGroup', tiles: [{ source: img('a') }, { source: img('concert'), kind: 'video', duration: '0:42' }, { source: img('c') }, { source: img('d'), kind: 'video', duration: '1:05' }] }) },
  { n: 26, title: 'Album · Caption + Overflow', content: (d) => ({ kind: 'imageGroup', tiles: [{ source: img('a') }, { source: img('b'), kind: 'video', duration: '0:12' }, { source: img('c') }, { source: img('d'), kind: 'video', duration: '0:30' }, { source: img('e') }], caption: d === 'outgoing' ? 'The whole night, in order.' : 'From the rooftop.' }) },
  { n: 27, title: 'Video + Caption', content: () => ({ kind: 'video', thumbnail: img('concert'), duration: '0:42', caption: 'The drop at 0:19.' }) },
  { n: 28, title: 'Reply · Album (mixed)', content: () => ({ kind: 'text', text: 'Second clip is the best one.' }), replyTo: { kind: 'imageGroup', thumbnails: [img('a'), img('concert'), img('c'), img('d')], count: 5, videoCount: 2 } },
  { n: 29, title: 'Reply · Album (videos)', content: () => ({ kind: 'text', text: 'Watching these now.' }), replyTo: { kind: 'imageGroup', thumbnails: [img('concert'), img('lights')], count: 2, videoCount: 2 } },
];

/** A Jewel AI document as the AI thread shows it (incoming, with its lead-in)
 * or as a friend forwarded it (outgoing, card only). */
function aiDoc(d: MessageDirection, document: Partial<AiDocumentMessageContent['document']>): MessageContent {
  const noop = () => {};
  return {
    kind: 'aiDocument',
    text: d === 'incoming' ? 'Here is a short report on the six largest cities, with a chart comparing them.' : undefined,
    document: {
      kind: 'report',
      title: 'Six Largest Cities of India: Population and Growth',
      summary: 'Population, 20-year growth and a chart comparing Delhi, Mumbai, Kolkata, Bengaluru, Chennai and Hyderabad.',
      onOpen: noop,
      onSendToChat: noop,
      onDownload: noop,
      onCopy: noop,
      ...document,
    },
  };
}

const MARKDOWN_SHORT = 'Here are **three** quick ideas:\n\n1. Rooftop dinner\n2. *Late* movie\n3. Board games at `Maya\'s`';

/** Every block `MarkdownMessage` knows, as an AI answer would write it. */
const MARKDOWN_RICH = [
  '## Solving a quadratic',
  'For $ax^2 + bx + c = 0$ the roots are:',
  '$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$',
  '> [!TIP]',
  '> Check the discriminant $\\Delta = b^2 - 4ac$ first.',
  '```python',
  'def roots(a, b, c):',
  '    d = (b * b - 4 * a * c) ** 0.5  # discriminant',
  '    return (-b + d) / (2 * a), (-b - d) / (2 * a)',
  '```',
  '| City | Rain (mm) |',
  '|---|---:|',
  '| Mumbai | 2,400 |',
  '| Delhi | 790 |',
  '| Chennai | 1,400 |',
  '```stats',
  'Mean: 1,530',
  'Max: 2,400 (Mumbai)',
  '```',
  '- [x] Read the [docs](https://example.com)',
  '- [ ] ~~Guess~~ measure',
].join('\n');

/** Long enough to collapse behind "Show more" (see `LONG_TEXT_COLLAPSED_LENGTH`). */
const LONG_TEXT = Array.from(
  { length: 12 },
  (_, i) => `Paragraph ${i + 1}: the venue moved the start to nine, so dinner first, then we walk over together.`,
).join(' ');

const SENDERS = ['Maya Chen', 'Dev Rao', '+91 98110 22417'];

const DELIVERY_STATES: { status: DeliveryState; label: string }[] = [
  { status: 'pending', label: 'Pending' },
  { status: 'sent', label: 'Sent' },
  { status: 'delivered', label: 'Delivered' },
  { status: 'seen', label: 'Seen' },
];

/** Visual index of every MessageBubble permutation — 15 content types × 3
 * layout states. Doubles as the usage reference for the component. */
export function MessageBubbleGalleryScreen() {
  const styles = useStyles(makeStyles);
  const { themeName, toggleTheme } = useTheme();
  return (
    <SafeAreaView testID="gallery.screen" style={styles.base} edges={['top']}>
      <ScrollView testID="gallery.scroll" contentContainerStyle={styles.content}>
        <Text style={[typography.headlineLgMobile, styles.title]}>Message Bubbles</Text>
        <Text style={[typography.bodyMd, styles.subtitle]}>
          15 content types × 3 layout states
        </Text>

        <Pressable
          testID="gallery.theme-toggle"
          onPress={toggleTheme}
          accessibilityRole="switch"
          accessibilityLabel={`Theme: ${themeName}. Tap to switch.`}
          style={({ pressed }) => [styles.toggle, pressed && { opacity: states.pressedOpacity }]}
        >
          <Text style={[typography.labelLg, styles.toggleLabel]}>
            {`Theme: ${themeName} · tap to switch`}
          </Text>
        </Pressable>

        {TYPES.map((type) => (
          <View key={type.n} style={styles.row}>
            <Text style={[typography.labelLg, styles.rowTitle]}>
              {String(type.n).padStart(2, '0')} · {type.title}
            </Text>
            {STATES.map((state, stateIndex) => (
              <MessageBubble
                key={state.label}
                testID={`gallery.bubble.${type.n}.${stateIndex}`}
                direction={state.direction}
                context={state.context}
                senderName={SENDERS[stateIndex]}
                content={type.content(state.direction)}
                replyTo={
                  type.replyTo
                    ? { senderName: SENDERS[stateIndex], content: type.replyTo }
                    : undefined
                }
                timestamp={state.direction === 'outgoing' ? '21:04' : '21:02'}
                status="seen"
              />
            ))}
          </View>
        ))}

        <View style={styles.row}>
          <Text style={[typography.labelLg, styles.rowTitle]}>Delivery Status</Text>
          {DELIVERY_STATES.map(({ status, label }) => (
            <MessageBubble
              key={status}
              direction="outgoing"
              content={{ kind: 'text', text: label }}
              timestamp="21:04"
              status={status}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  base: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    gap: spacing.lg,
  },
  toggle: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  toggleLabel: {
    color: colors.primary,
  },
  title: {
    color: colors.onSurface,
  },
  subtitle: {
    color: colors.onSurfaceVariant,
    marginTop: -spacing.md,
  },
  row: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  rowTitle: {
    color: colors.primary,
    marginBottom: spacing.xs,
  },
});
