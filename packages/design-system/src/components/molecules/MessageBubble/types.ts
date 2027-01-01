import { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import { DeliveryState } from '../../atoms/DeliveryStatus';
import type { DocumentCardProps } from '../DocumentCard';

/** Which side of the thread the message sits on. Drives fill, text colour,
 * corner rounding and alignment. */
export type MessageDirection = 'incoming' | 'outgoing';

/** 1-on-1 vs group thread. In a group, incoming bubbles carry a sender header;
 * neither context renders an avatar — identity comes from the Header. */
export type MessageContext = 'direct' | 'group';

/** How long text collapses behind a "Show more" link. Shared by `text`
 * messages and media captions (`imageGroup`, `textImage`, `video`), which
 * collapse the same way with the same defaults. */
export interface CollapsibleTextOptions {
  /** Long text renders collapsed, with a "Show more" link under it that
   * expands the bubble to the whole text. It collapses when it is longer than
   * `collapsedLength` × 1.25 characters, or has more than `collapsedLines`
   * lines. The collapsed preview is cut at whichever limit comes first, on a
   * word boundary, and ends with "…". Expanding is one-way.
   * Defaults: `LONG_TEXT_COLLAPSED_LENGTH` (600) and
   * `LONG_TEXT_COLLAPSED_LINES` (12). Pass `Infinity` to never collapse. */
  collapsedLength?: number;
  collapsedLines?: number;
  /** Start expanded. The bubble keeps its own expanded state after that, so
   * this only matters on mount. A virtualised list that unmounts off-screen
   * rows should remember which messages were expanded (see `onExpand`) and
   * pass this back so they don't re-collapse on the way back. */
  defaultExpanded?: boolean;
  /** Called when the reader taps "Show more". */
  onExpand?: () => void;
  /** Tappable spans in the text (links, phone numbers), found by the app.
   * Sorted by `start` and non-overlapping; anything else (out of range,
   * overlapping an earlier span) is ignored. Each span is underlined in the
   * skin's link colour, has the accessibility role "link", and has the ID
   * `<text testID>.link.<i>`, `i` being its index in this array. While the
   * text is collapsed, spans past the cut are dropped and a span crossing it
   * is cut short. Omit or pass `[]` for plain text. */
  links?: TextLink[];
  /** Called when a span is tapped. Pressing a span (with either handler
   * set) doesn't fire the bubble's `onPress`/`onLongPress`; swipe-to-reply
   * still works. */
  onPressLink?: (link: TextLink) => void;
  /** Called when a span is long-pressed. */
  onLongPressLink?: (link: TextLink) => void;
}

/** A tappable span in message text or a caption (see
 * `CollapsibleTextOptions.links`). */
export interface TextLink {
  /** UTF-16 offset of the span's first character in the text. */
  start: number;
  /** UTF-16 offset just past the span's last character (exclusive). */
  end: number;
  kind: 'url' | 'phone';
  /** Whatever the app wants back, e.g. the normalised URL or number. */
  value: string;
}

/** Plain text. Wraps at the bubble's max width with the timestamp on its own
 * row underneath — except for a message short enough to confidently fit one
 * line (see `COMPACT_TEXT_MAX_LENGTH` in `MessageContent.tsx`, e.g. "Hi" or a
 * single emoji), which instead renders through a compact variant with the
 * timestamp trailing inline at the end of that line. Chosen automatically
 * from the text itself — not a prop on this type. Long text collapses (see
 * `CollapsibleTextOptions`); the link is `.text.more`. */
export interface TextMessageContent extends CollapsibleTextOptions {
  kind: 'text';
  text: string;
}

/** Rich text written in Markdown, e.g. an AI answer: headings, lists, code
 * blocks, tables, maths, callouts (see `MarkdownMessage`). Never collapses.
 * A message with a code block, table, maths, chart or callout takes a fixed
 * share of the row (`MARKDOWN_BUBBLE_WIDTH_FRACTION`) so those can scroll
 * sideways; anything else shrink-wraps like `text`. Safe to re-render on
 * every streamed piece of text. */
export interface MarkdownMessageContent {
  kind: 'markdown';
  text: string;
  /** Called with a tapped link's address. */
  onLinkPress?: (url: string) => void;
  /** Shows Copy on code blocks; called with the code. */
  onCopyCode?: (code: string) => void;
  /** Lets the reader select the text. */
  selectable?: boolean;
}

/** A single photo filling the bubble shape. */
export interface ImageMessageContent {
  kind: 'image';
  source: ImageSourcePropType;
  /** The media's own shape, width ÷ height (e.g. 9/16 for a portrait
   * phone photo). Defaults to 4:3. Clamped to `MEDIA_MIN_ASPECT` (4:5,
   * tallest) – `MEDIA_MAX_ASPECT` (16:9, widest): media outside that range
   * fills the box and is cropped, centred (top/bottom when taller, sides
   * when wider). Pass the real ratio; the bubble does the clamping. */
  aspectRatio?: number;
  onPress?: () => void;
}

/** One tile of an `imageGroup` album: a photo, or a video's thumbnail. */
export interface MediaTile {
  source: ImageSourcePropType;
  /** Defaults to `'image'`. A video tile draws a small play glyph and its
   * `duration` badge. */
  kind?: 'image' | 'video';
  /** e.g. "0:42", shown on video tiles */
  duration?: string;
}

/** 2×2 grid with a `+N` overflow badge on the last tile when more than four
 * items are supplied. Two items render as a single row, three as a row plus
 * a full-width tile. Pass `tiles` for an album that mixes photos and videos,
 * or `sources` for photos only; when both are given, `tiles` wins. One of the
 * two is needed. */
export interface ImageGroupMessageContent extends CollapsibleTextOptions {
  kind: 'imageGroup';
  /** Photos only. Ignored when `tiles` is given. */
  sources?: ImageSourcePropType[];
  /** Photos and videos, in order. Wins over `sources`. */
  tiles?: MediaTile[];
  /** Text under the grid, drawn like `textImage`'s caption; a long one
   * collapses the same way (the `CollapsibleTextOptions` fields apply to it). */
  caption?: string;
  onPressItem?: (index: number) => void;
}

/** Photo stacked above a caption inside one container. A long caption
 * collapses behind "Show more" (`.caption.more`) like long `text`; the
 * `CollapsibleTextOptions` fields apply to the caption. Tapping "Show more"
 * only expands: it doesn't fire the photo's `onPress` or the bubble's
 * `onLongPress`. */
export interface TextImageMessageContent extends CollapsibleTextOptions {
  kind: 'textImage';
  source: ImageSourcePropType;
  caption: string;
  /** The media's own shape, width ÷ height (e.g. 9/16 for a portrait
   * phone photo). Defaults to 4:3. Clamped to `MEDIA_MIN_ASPECT` (4:5,
   * tallest) – `MEDIA_MAX_ASPECT` (16:9, widest): media outside that range
   * fills the box and is cropped, centred (top/bottom when taller, sides
   * when wider). Pass the real ratio; the bubble does the clamping. */
  aspectRatio?: number;
  onPress?: () => void;
}

/** Sticker art. Renders with no bubble fill — art, an optional caption, then
 * timestamp. */
export interface StickerMessageContent {
  kind: 'sticker';
  source: ImageSourcePropType;
  /** Square edge length. Defaults to 132. */
  size?: number;
  /** Optional caption line below the art, same treatment as `textImage`'s. */
  caption?: string;
}

/** Animated image with a `GIF` pill badge, top-left. */
export interface GifMessageContent {
  kind: 'gif';
  source: ImageSourcePropType;
  /** The media's own shape, width ÷ height (e.g. 9/16 for a portrait
   * phone photo). Defaults to 4:3. Clamped to `MEDIA_MIN_ASPECT` (4:5,
   * tallest) – `MEDIA_MAX_ASPECT` (16:9, widest): media outside that range
   * fills the box and is cropped, centred (top/bottom when taller, sides
   * when wider). Pass the real ratio; the bubble does the clamping. */
  aspectRatio?: number;
  onPress?: () => void;
}

/** Thumbnail with a centred play control and a duration badge, bottom-right. */
export interface VideoMessageContent extends CollapsibleTextOptions {
  kind: 'video';
  thumbnail: ImageSourcePropType;
  duration: string;
  /** The media's own shape, width ÷ height (e.g. 9/16 for a portrait
   * phone photo). Defaults to 4:3. Clamped to `MEDIA_MIN_ASPECT` (4:5,
   * tallest) – `MEDIA_MAX_ASPECT` (16:9, widest): media outside that range
   * fills the box and is cropped, centred (top/bottom when taller, sides
   * when wider). Pass the real ratio; the bubble does the clamping. */
  aspectRatio?: number;
  /** Text under the video, drawn like `textImage`'s caption; a long one
   * collapses the same way (the `CollapsibleTextOptions` fields apply to it). */
  caption?: string;
  onPlay?: () => void;
}

/** Play control, waveform and duration counter. */
export interface VoiceMessageContent {
  kind: 'voice';
  duration: string;
  /** Relative bar heights (0-1). A default pattern is used if omitted. */
  waveform?: number[];
  /** 0-1 playback position; bars before it render at full opacity. */
  progress?: number;
  /** Supply with `onTogglePlay` to control playback from outside; omit to let
   * the bubble track its own play state. */
  playing?: boolean;
  onTogglePlay?: () => void;
}

/** Transfer state for content that must be fetched before it's usable.
 * Omit for the normal, fully-loaded look — `'downloading'` shows an
 * intermediate progress treatment, `'failed'` shows a failure glyph (and,
 * where a handler is given, a tap-to-retry). */
export type AttachmentStatus = 'downloading' | 'failed';

/** A shared file: name, size and type badge. `onPress` opens/saves it when
 * loaded; while `status` is `'downloading'` or `'failed'` it instead retries
 * or is disabled, at the consumer's discretion. */
export interface DocumentMessageContent {
  kind: 'document';
  fileName: string;
  fileSize: string;
  /** Short extension (`'pdf'`, `'doc'`, `'zip'`, ...) — drives the glyph. */
  fileType: string;
  status?: AttachmentStatus;
  onPress?: () => void;
}

/** A shared pin: static map thumbnail plus a label/address. Omit `mapImage`
 * to show a generic map placeholder tile (e.g. while a real preview is still
 * being generated). */
export interface LocationMessageContent {
  kind: 'location';
  mapImage?: ImageSourcePropType;
  label: string;
  address?: string;
  status?: AttachmentStatus;
  onPress?: () => void;
}

/** A shared contact card: avatar (or initials fallback), name and a subtitle
 * line (phone number, etc). */
export interface ContactMessageContent {
  kind: 'contact';
  name: string;
  subtitle?: string;
  avatar?: ImageSourcePropType;
  initials?: string;
  status?: AttachmentStatus;
  onPress?: () => void;
}

/** An unfurled link preview: title/description/image pulled from the target
 * page, plus the site name and raw URL. Any of the unfurled fields may be
 * absent (e.g. while `status === 'downloading'`, or a page with no OG tags). */
export interface LinkMessageContent {
  kind: 'link';
  url: string;
  title?: string;
  description?: string;
  image?: ImageSourcePropType;
  siteName?: string;
  status?: AttachmentStatus;
  onPress?: () => void;
}

/** A Jewel AI document (see `DocumentCard`): an optional lead-in written in
 * Markdown, then the document's card. Takes the same definite width as wide
 * Markdown. Not to be confused with `document`, a shared file. */
export interface AiDocumentMessageContent {
  kind: 'aiDocument';
  /** The short chat reply that came with the document. */
  text?: string;
  /** The card; its tone follows the bubble's direction. */
  document: Omit<DocumentCardProps, 'tone' | 'testID'>;
  /** Called with a tapped link's address in `text`. */
  onLinkPress?: (url: string) => void;
}

export type MessageContent =
  | TextMessageContent
  | MarkdownMessageContent
  | AiDocumentMessageContent
  | ImageMessageContent
  | ImageGroupMessageContent
  | TextImageMessageContent
  | StickerMessageContent
  | GifMessageContent
  | VideoMessageContent
  | VoiceMessageContent
  | DocumentMessageContent
  | LocationMessageContent
  | ContactMessageContent
  | LinkMessageContent;

/** What the quoted message was. Each kind renders its own 40pt artefact
 * alongside the sender name inside the quote block. */
export type QuotedContent =
  | { kind: 'text'; snippet: string }
  | { kind: 'image'; thumbnail: ImageSourcePropType }
  | { kind: 'video'; thumbnail: ImageSourcePropType; duration?: string }
  | { kind: 'sticker'; source: ImageSourcePropType }
  | { kind: 'gif'; thumbnail: ImageSourcePropType }
  | {
      kind: 'imageGroup';
      thumbnails: ImageSourcePropType[];
      /** Items in the album; defaults to `thumbnails.length`. */
      count?: number;
      /** How many of `count` are videos. The label reads "N photos" with
       * none, "N videos" when all are, otherwise "N items". */
      videoCount?: number;
    }
  | { kind: 'voice'; duration: string }
  | { kind: 'document'; fileName: string }
  | { kind: 'aiDocument'; title: string }
  | { kind: 'location'; label: string }
  | { kind: 'contact'; name: string }
  | { kind: 'link'; title?: string; url: string };

/** The message being replied to, rendered as a nested quote block at the top
 * of the bubble. */
export interface QuotedMessage {
  senderName: string;
  content: QuotedContent;
  /** Jump to the quoted message. */
  onPress?: () => void;
}

export interface MessageBubbleProps {
  direction: MessageDirection;
  /** Defaults to `'direct'`. */
  context?: MessageContext;
  /** Shown as the sender header on incoming group messages; ignored otherwise. */
  senderName?: string;
  content: MessageContent;
  replyTo?: QuotedMessage;
  timestamp: string;
  /** Outgoing only — incoming messages have no delivery state to report.
   * `'pending'` is for a message not yet submitted to the server (optimistic
   * send), shown with a clock glyph in place of the ticks. */
  status?: DeliveryState;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Enables swipe-to-reply (drag toward the thread's center, release past a
   * threshold) when provided. Fires once per completed swipe; the bubble
   * always springs back to place, whether or not the threshold was met. */
  onSwipeReply?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Stable ID for E2E tools (Maestro/Detox), set on the bubble itself. Child
   * elements derive from it: `.text`, `.sender`, `.quote`, `.meta`,
   * `.timestamp`, `.status`, `.text.more` (the "Show more" link on long
   * text), `.media`, `.tile.<i>`, `.tile.<i>.video`, `.voice.play`,
   * `.document`, `.contact`, `.sticker`, `.caption`, `.caption.more` (the
   * "Show more" link on a long caption), `.text.link.<i>` /
   * `.caption.link.<i>` (spans from `links`), `.retry`. */
  testID?: string;
}
