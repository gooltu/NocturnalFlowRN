import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { subTestID } from '../../../../utils';
import { fontFamilies, spacing, states, typography, useThemeColors, useStyles, ThemeColors } from '../../../../theme';
import { bubbleSkin, BUBBLE_MAX_WIDTH } from '../bubbleTheme';
import { MessageContent as MessageContentModel, MessageDirection } from '../types';
import { AttachmentScrim } from './AttachmentScrim';
import { ContactContent } from './ContactContent';
import { DocumentContent } from './DocumentContent';
import { ImageGrid } from './ImageGrid';
import { LinkMedia } from './LinkMedia';
import { LocationMedia } from './LocationMedia';
import { MediaBadge, PlayHalo } from './MediaChrome';
import { MessageMeta, MessageMetaProps } from './MessageMeta';
import { MarkdownMessage } from '../../MarkdownMessage';
import { DocumentCard } from '../../DocumentCard';
import { TextContent } from './TextContent';
import { Caption } from './Caption';
import { VoiceContent } from './VoiceContent';

export interface MessageContentProps {
  direction: MessageDirection;
  content: MessageContentModel;
  meta: MessageMetaProps;
  /** Sender header (group incoming) — placed inside the padding for flow
   * content, or in its own strip above full-bleed media. */
  header?: React.ReactNode;
  /** Quoted reply block, placed the same way as the header. */
  quote?: React.ReactNode;
  /** Raw sender name, independent of whether `header` renders it — the
   * sticker case folds it into the sticker `Image`'s accessibility label
   * even though a sticker never shows a visible header strip. */
  senderName?: string;
  /** The bubble's E2E ID; every part here derives its own ID from it. */
  testID?: string;
}

/** Shape for single media with no `aspectRatio` (width ÷ height). */
const DEFAULT_ASPECT = 4 / 3;
/** Tallest shape a single photo, GIF or video thumbnail takes (width ÷
 * height). Taller media is cropped top and bottom, centred. */
export const MEDIA_MIN_ASPECT = 4 / 5;
/** Widest shape a single photo, GIF or video thumbnail takes (width ÷
 * height). Wider media is cropped at the sides, centred. */
export const MEDIA_MAX_ASPECT = 16 / 9;

/** The box shape for single media: the given ratio held between
 * `MEDIA_MIN_ASPECT` and `MEDIA_MAX_ASPECT`, or `DEFAULT_ASPECT` when it's
 * missing or not a usable number. */
export function clampMediaAspect(aspectRatio?: number): number {
  if (aspectRatio === undefined || !Number.isFinite(aspectRatio) || aspectRatio <= 0) return DEFAULT_ASPECT;
  return Math.min(MEDIA_MAX_ASPECT, Math.max(MEDIA_MIN_ASPECT, aspectRatio));
}

/** Renders a message body by content kind and positions the meta row, header
 * and quote for that kind. Flow content (text, voice) stacks everything in one
 * padded column; media content keeps the media full-bleed with the header and
 * caption on their own padded strips; the sticker case has no padding and no
 * bubble fill (that's conditional in `MessageBubble`'s shell) — just the art
 * capped at `BUBBLE_MAX_WIDTH`, an optional caption line, then the meta. */
export function MessageContent({ direction, content, meta, header, quote, senderName, testID }: MessageContentProps) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const skin = bubbleSkin(colors, direction);
  const id = (...parts: Array<string | number>) => subTestID(testID, ...parts);
  const metaProps = { ...meta, testID: id('meta'), bubbleTestID: testID };

  switch (content.kind) {
    case 'sticker':
      return (
        <View style={styles.stickerFrame}>
          {header}
          {quote}
          <Image
            source={content.source}
            style={{ width: content.size ?? 150, height: content.size ?? 150 }}
            resizeMode="contain"
            testID={id('sticker')}
            accessibilityRole="image"
            accessibilityLabel={senderName ? `Sticker from ${senderName}` : 'Sticker'}
          />
          {/* {!!content.caption && (
            <Caption direction={direction} text={content.caption} testID={id('caption')} />
          )} */}
          {/* <View style={{ backgroundColor: colors.primary }}> */}
          <MessageMeta {...metaProps} />
          {/* ?</View */}
        </View>
      );

    case 'text':
      return (
        <View style={styles.flowPad}>
          {header}
          {quote}
          <TextContent direction={direction} content={content} testID={id('text')} />
          <MessageMeta {...metaProps} />
        </View>
      );

    case 'markdown':
      return (
        <View style={styles.flowPad}>
          {header}
          {quote}
          <MarkdownMessage
            tone={direction}
            text={content.text}
            onLinkPress={content.onLinkPress}
            onCopyCode={content.onCopyCode}
            selectable={content.selectable}
            testID={id('markdown')}
          />
          <MessageMeta {...metaProps} />
        </View>
      );

    case 'aiDocument':
      return (
        <View style={[styles.flowPad, styles.aiDocument]}>
          {header}
          {quote}
          {!!content.text && (
            <MarkdownMessage tone={direction} text={content.text} onLinkPress={content.onLinkPress} testID={id('markdown')} />
          )}
          <DocumentCard {...content.document} tone={direction} testID={id('aiDocument')} />
          <MessageMeta {...metaProps} />
        </View>
      );

    case 'voice':
      return (
        <View style={styles.flowPad}>
          {header}
          {quote}
          <VoiceContent direction={direction} content={content} testID={id('voice')} />
          <MessageMeta {...metaProps} />
        </View>
      );

    case 'document':
      return (
        <View style={styles.flowPad}>
          {header}
          {quote}
          <DocumentContent direction={direction} content={content} testID={id('document')} />
          <MessageMeta {...metaProps} />
        </View>
      );

    case 'contact':
      return (
        <View style={styles.flowPad}>
          {header}
          {quote}
          <ContactContent direction={direction} content={content} testID={id('contact')} />
          <MessageMeta {...metaProps} />
        </View>
      );

    case 'image':
      return (
        <MediaFrame header={header} quote={quote}>
          <Tappable testID={id('media')} onPress={content.onPress}>
            <MediaImage source={content.source} aspectRatio={content.aspectRatio} />
          </Tappable>
          <CaptionStrip meta={metaProps} />
        </MediaFrame>
      );

    case 'imageGroup':
      return (
        <MediaFrame header={header} quote={quote}>
          <ImageGrid
            tiles={content.tiles ?? (content.sources ?? []).map((source) => ({ source }))}
            onPressItem={content.onPressItem}
            testID={testID}
          />
          <CaptionStrip meta={metaProps}>
            {!!content.caption && (
              <Caption direction={direction} text={content.caption} options={content} testID={id('caption')} />
            )}
          </CaptionStrip>
        </MediaFrame>
      );

    case 'textImage':
      return (
        <MediaFrame header={header} quote={quote}>
          <Tappable testID={id('media')} onPress={content.onPress}>
            <MediaImage source={content.source} aspectRatio={content.aspectRatio} />
          </Tappable>
          <CaptionStrip meta={metaProps}>
            <Caption direction={direction} text={content.caption} options={content} testID={id('caption')} />
          </CaptionStrip>
        </MediaFrame>
      );

    case 'gif':
      return (
        <MediaFrame header={header} quote={quote}>
          <Tappable testID={id('media')} onPress={content.onPress}>
            <MediaImage source={content.source} aspectRatio={content.aspectRatio} />
            <View style={styles.topLeftBadge} pointerEvents="none">
              <MediaBadge label="GIF" />
            </View>
          </Tappable>
          <CaptionStrip meta={metaProps} />
        </MediaFrame>
      );

    case 'video':
      return (
        <MediaFrame header={header} quote={quote}>
          <Tappable testID={id('media')} onPress={content.onPlay} label="Play video">
            <MediaImage source={content.thumbnail} aspectRatio={content.aspectRatio} />
            <PlayHalo />
            <View style={styles.bottomRightBadge} pointerEvents="none">
              <MediaBadge label={content.duration} />
            </View>
          </Tappable>
          <CaptionStrip meta={metaProps}>
            {!!content.caption && (
              <Caption direction={direction} text={content.caption} options={content} testID={id('caption')} />
            )}
          </CaptionStrip>
        </MediaFrame>
      );

    case 'location':
      return (
        <MediaFrame header={header} quote={quote}>
          <Tappable testID={id('media')} onPress={content.onPress} label="Open location">
            <LocationMedia content={content} />
            {content.status && (
              <AttachmentScrim
                status={content.status}
                downloadingLabel="Loading location…"
                failedLabel="Couldn’t load location"
                onRetry={content.onPress}
                testID={id('retry')}
              />
            )}
          </Tappable>
          <CaptionStrip meta={metaProps}>
            <Text style={[typography.bodyMd, { color: skin.text }]} numberOfLines={1}>
              {content.label}
            </Text>
            {!!content.address && (
              <Text style={[typography.labelSm, { color: skin.meta }]} numberOfLines={1}>
                {content.address}
              </Text>
            )}
          </CaptionStrip>
        </MediaFrame>
      );

    case 'link':
      return (
        <MediaFrame header={header} quote={quote}>
          <Tappable testID={id('media')} onPress={content.onPress} label="Open link">
            <LinkMedia content={content} />
            {content.status && (
              <AttachmentScrim
                status={content.status}
                downloadingLabel="Fetching preview…"
                failedLabel="Couldn’t load preview"
                onRetry={content.onPress}
                testID={id('retry')}
              />
            )}
          </Tappable>
          <CaptionStrip meta={metaProps}>
            {!!content.siteName && (
              <Text style={[typography.labelSm, styles.linkSite, { color: skin.meta }]} numberOfLines={1}>
                {content.siteName.toUpperCase()}
              </Text>
            )}
            {!!content.title && (
              <Text style={[typography.bodyMd, styles.linkTitle, { color: skin.text }]} numberOfLines={2}>
                {content.title}
              </Text>
            )}
            {!!content.description && (
              <Text style={[typography.labelSm, { color: skin.meta }]} numberOfLines={2}>
                {content.description}
              </Text>
            )}
            <Text style={[typography.labelSm, { color: skin.meta }]} numberOfLines={1}>
              {content.url}
            </Text>
          </CaptionStrip>
        </MediaFrame>
      );
  }
}

/** Single media (photo, GIF, video thumbnail), full width, in a box clamped
 * to 4:5–16:9 (`clampMediaAspect`); `cover` crops whatever falls outside,
 * centred. The full image is the app's viewer's job. */
function MediaImage({
  source,
  aspectRatio,
}: {
  source: MediaContentSource;
  aspectRatio?: number;
}) {
  return (
    <Image
      source={source}
      style={{ width: '100%', aspectRatio: clampMediaAspect(aspectRatio) }}
      resizeMode="cover"
    />
  );
}

type MediaContentSource = React.ComponentProps<typeof Image>['source'];

/** Media types share a vertical frame with no padding — the media is
 * full-bleed. A group sender header sits in its own padded strip above it. */
function MediaFrame({
  header,
  quote,
  children,
}: {
  header?: React.ReactNode;
  quote?: React.ReactNode;
  children: React.ReactNode;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.mediaFrame}>
      {header && <View style={styles.mediaStrip}>{header}</View>}
      {quote && <View style={styles.mediaStrip}>{quote}</View>}
      {children}
    </View>
  );
}

function CaptionStrip({
  meta,
  children,
}: {
  meta: MessageMetaProps;
  children?: React.ReactNode;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.captionStrip}>
      {children}
      <MessageMeta {...meta} />
    </View>
  );
}

/** Wraps tappable media without adding layout when there's no handler. */
function Tappable({
  onPress,
  label,
  testID,
  children,
}: {
  onPress?: () => void;
  label?: string;
  testID?: string;
  children: React.ReactNode;
}) {
  const styles = useStyles(makeStyles);
  if (!onPress) return <View testID={testID} style={styles.mediaLayer}>{children}</View>;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.mediaLayer, pressed && { opacity: states.pressedOpacity }]}
    >
      {children}
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  stickerFrame: {
    //maxWidth: BUBBLE_MAX_WIDTH,
    gap: 6,
  },
  flowPad: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 6,
  },
  // The card is a panel of its own: tighter side padding, more room between parts.
  aiDocument: {
    paddingHorizontal: spacing.sm + 2,
    gap: spacing.sm,
  },
  mediaFrame: {
    overflow: 'hidden',
  },
  mediaStrip: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  mediaLayer: {
    position: 'relative',
  },
  captionStrip: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm + 2,
    gap: spacing.xs,
  },
  topLeftBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
  },
  bottomRightBadge: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
  },
  linkSite: {
    letterSpacing: 0.5,
  },
  linkTitle: {
    fontFamily: fontFamilies.interSemiBold,
  },
});
