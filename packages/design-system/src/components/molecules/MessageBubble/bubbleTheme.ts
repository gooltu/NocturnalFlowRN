import { DimensionValue, ViewStyle } from 'react-native';
import { radius, ThemeColors } from '../../../theme';
import { MessageDirection } from './types';

/** Sticker bubbles are capped rather than sized: the canvas bakes 260pt
 * against a 390pt frame, which is this proportion. Flow-content and media
 * bubbles no longer use this — flow content is unconstrained width-wise, and
 * media resolves a definite pixel width via `MEDIA_BUBBLE_WIDTH_FRACTION`
 * below. */
export const BUBBLE_MAX_WIDTH: DimensionValue = '75%';

/** Media bubbles need a definite *pixel* width for `aspectRatio` to resolve
 * (unlike `BUBBLE_MAX_WIDTH`, which only caps a shrink-wrapped box). A
 * percentage string here requires every ancestor up to a definite-width one
 * to also be definite-width — `SwipeToReply`'s wrapper views are
 * shrink-to-fit, which broke that chain and collapsed media bubbles to a
 * few dozen px. Resolve against the window directly instead, via
 * `useWindowDimensions()` in `MessageBubble`, so it's independent of
 * whatever wraps the bubble. */
export const MEDIA_BUBBLE_WIDTH_FRACTION = 0.75;

/** Backstop for the text-bubble cap: a text bubble is never wider than this
 * share of the window. The cap itself is `MessageBubble`'s flex
 * width-limiter row (75% of the row), which only works when the row gets a
 * definite width from its parent. Inside a shrink-wrapped parent (a plain
 * `<View>` between an `alignItems: 'flex-end'` column and the bubble, say)
 * the row's 25% filler resolves to nothing and wrapping text runs the
 * parent's full width; this pixel cap, from the window like media's, keeps
 * it in bounds whatever wraps the bubble. */
export const TEXT_BUBBLE_MAX_WIDTH_FRACTION = 0.75;

/** A Markdown bubble holding a code block, table, maths or chart takes this
 * share of the window (definite, like media, so those can scroll sideways
 * inside it). Wider than media: code and tables need the room. */
export const MARKDOWN_BUBBLE_WIDTH_FRACTION = 0.88;

/** Scrims and media badges sit on `surface-container-lowest`; translucency
 * comes from opacity, never from an alpha hex. */
export const scrimColor = (colors: ThemeColors) => colors.surfaceContainerLowest;
export const SCRIM_OPACITY = 0.72;

/** Gap between tiles in a photo grid. */
export const GRID_GUTTER = 2;

/** Every colour decision that depends on which side of the thread a bubble is
 * on lives here, so content parts never branch on direction themselves. */
export interface BubbleSkin {
  /** Bubble background. */
  fill: string;
  /** Body copy. */
  text: string;
  /** Timestamp, and any secondary label inside the bubble. */
  meta: string;
  /** In-bubble text links, e.g. the "Show more" toggle on long text. */
  link: string;
  /** Quoted-reply box fill. `surface-container-high` would disappear into the
   * orange outgoing bubble, so outgoing quotes sit on `primary` instead. */
  quoteFill: string;
  /** 2px left rule on the quote block, and the quoted sender's name. */
  quoteAccent: string;
  /** Quoted snippet text. */
  quoteSnippet: string;
  /** Outgoing snippets recede by opacity rather than by changing colour. */
  quoteSnippetOpacity: number;
  /** Voice-note play control. */
  playFill: string;
  playGlyph: string;
  /** Waveform bars, and the quoted-voice mic tile. */
  wave: string;
  quoteTileFill: string;
  corners: ViewStyle;
}

const incoming = (colors: ThemeColors): BubbleSkin => ({
  fill: colors.surfaceContainer,
  text: colors.onSurface,
  meta: colors.onSurfaceVariant,
  link: colors.primary,
  quoteFill: colors.surfaceContainerHigh,
  quoteAccent: colors.primary,
  quoteSnippet: colors.onSurfaceVariant,
  quoteSnippetOpacity: 1,
  playFill: colors.primary,
  playGlyph: colors.onPrimary,
  wave: colors.onSurfaceVariant,
  quoteTileFill: colors.surfaceContainer,
  corners: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    borderBottomLeftRadius: radius.sm,
  },
});

const outgoing = (colors: ThemeColors): BubbleSkin => ({
  fill: colors.primaryContainer,
  text: colors.onPrimaryContainer,
  meta: colors.onPrimaryContainer,
  // `primary` would sit too close to the orange fill; the link is told apart
  // from body copy by its semibold label weight instead.
  link: colors.onPrimaryContainer,
  quoteFill: colors.primary,
  quoteAccent: colors.onPrimaryContainer,
  quoteSnippet: colors.onPrimaryContainer,
  quoteSnippetOpacity: 0.8,
  playFill: colors.onPrimaryContainer,
  playGlyph: colors.primaryContainer,
  wave: colors.onPrimaryContainer,
  quoteTileFill: colors.primaryContainer,
  corners: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.sm,
  },
});

export function bubbleSkin(colors: ThemeColors, direction: MessageDirection): BubbleSkin {
  return direction === 'outgoing' ? outgoing(colors) : incoming(colors);
}

/** Group sender names all use one accent — senders are told apart by the name
 * itself, which keeps `presence-online`, `read-receipt` and `warning` reserved
 * for the status meanings they carry elsewhere in the system. */
export const senderAccent = (colors: ThemeColors) => colors.primary;
