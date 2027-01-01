export { MessageBubble } from './MessageBubble';
export { describeQuotedContent, QUOTE_TEXT_MIN_WIDTH } from './parts/QuoteBlock';
export { MARKDOWN_BUBBLE_WIDTH_FRACTION, TEXT_BUBBLE_MAX_WIDTH_FRACTION } from './bubbleTheme';
export { MEDIA_MIN_ASPECT, MEDIA_MAX_ASPECT, clampMediaAspect } from './parts/MessageContent';
export { LONG_TEXT_COLLAPSED_LENGTH, LONG_TEXT_COLLAPSED_LINES } from './parts/CollapsibleText';
export type {
  MessageBubbleProps,
  MessageDirection,
  MessageContext,
  MessageContent,
  CollapsibleTextOptions,
  TextLink,
  TextMessageContent,
  MarkdownMessageContent,
  AiDocumentMessageContent,
  ImageMessageContent,
  ImageGroupMessageContent,
  MediaTile,
  TextImageMessageContent,
  StickerMessageContent,
  GifMessageContent,
  VideoMessageContent,
  VoiceMessageContent,
  AttachmentStatus,
  DocumentMessageContent,
  LocationMessageContent,
  ContactMessageContent,
  LinkMessageContent,
  QuotedMessage,
  QuotedContent,
} from './types';
