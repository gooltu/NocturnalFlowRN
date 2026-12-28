import React, { useEffect, useRef, useState } from 'react';
import { Mic, Plus, Send, Smile, X } from 'lucide-react-native';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { subTestID } from '../../../utils';
import { iconTokens, radius, spacing, states, typography, useThemeColors, useStyles, ThemeColors } from '../../../theme';
import { IconButton } from '../../atoms/IconButton';
import { describeQuotedContent } from '../../molecules/MessageBubble/parts/QuoteBlock';
import { QuotedMessage } from '../../molecules/MessageBubble/types';
import { EmojiGifPanel } from './parts/EmojiGifPanel';
import { formatDuration, RecorderPhase, VoiceRecorderPanel } from './parts/VoiceRecorderPanel';
import { ChatInputBarProps, PickerMediaItem } from './types';

/** How often the mock recorder ticks — drives both the elapsed-time counter
 * and a new fake waveform bar, so the two stay in lockstep. */
const RECORDER_TICK_MS = 120;
/** Sliding window of bars kept while recording — older ones fall off so the
 * row doesn't grow unbounded. */
const MAX_WAVEFORM_BARS = 40;

/** Fixed bottom composer: an optional reply bar (quoted message + close
 * button), an emoji-face button that toggles an emoji/sticker/GIF panel in
 * place of the native keyboard, attachment icon, text input, and a send/mic
 * button that swaps based on whether there's text. Rides the keyboard via a
 * `Keyboard` show/hide listener driving a reanimated shared value (translateY
 * on the interaction thread). The lift is not the raw keyboard height: on
 * show, the bar measures how far its own bottom edge already sits above the
 * window bottom (e.g. a screen's `SafeAreaView edges={['bottom']}`, a tab
 * bar) and subtracts that, plus its own home-indicator padding (which the
 * keyboard covers), so the input row lands flush on the keyboard whatever the
 * consuming layout. Used rather than `KeyboardAvoidingView` or
 * `useAnimatedKeyboard` — `KeyboardAvoidingView`'s window-resize-based offset
 * breaks under Android's mandatory edge-to-edge window (Expo SDK 54+), and
 * `useAnimatedKeyboard`'s native-cached height can read stale/nonzero on a
 * fresh mount of this screen. A shared value always starts at 0 per mount and
 * only moves in response to a live event, so neither bites here. This is the
 * most failure-prone piece of a messenger UI. */
export function ChatInputBar({
  onSend,
  onAttach,
  replyTo,
  onCancelReply,
  stickers,
  gifs,
  onSendSticker,
  onSendGif,
  onSendVoiceNote,
  onRecordingStart,
  onRecordingStop,
  onDiscardRecording,
  previewPlaying,
  onTogglePreviewPlayback,
  keyboardOffset: keyboardOffsetProp,
  showAttach = true,
  showVoiceNote = true,
  testID,
}: ChatInputBarProps) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const [text, setText] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [recorderPhase, setRecorderPhase] = useState<RecorderPhase | 'idle'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [internalPreviewPlaying, setInternalPreviewPlaying] = useState(false);
  const isPreviewControlled = previewPlaying !== undefined;
  const isPreviewPlaying = isPreviewControlled ? previewPlaying : internalPreviewPlaying;
  const insets = useSafeAreaInsets();
  const hasText = text.trim().length > 0;
  const inputRef = useRef<TextInput>(null);
  const internalKeyboardOffset = useSharedValue(0);
  // Caller-supplied shared value wins, so a screen can mirror the exact lift
  // (e.g. shrink its message list by the same amount) instead of re-deriving
  // it from raw keyboard height, which over-counts any bottom inset.
  const keyboardOffset = keyboardOffsetProp ?? internalKeyboardOffset;
  const keyboardAvoidingStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboardOffset.value }],
  }));
  // Untransformed outer wrapper: measured on keyboard show to find how far the
  // bar's bottom edge already sits above the window bottom. The translateY
  // lives on the inner Animated.View, so this measurement never includes it.
  const rootRef = useRef<View>(null);
  const frame = useSafeAreaFrame();
  // The input row's bottom padding clears the home indicator / nav bar when
  // the keyboard is closed. The keyboard covers that strip, so while it's up
  // the row only needs `spacing.sm` — the difference is folded into the lift.
  const bottomPadding = Math.max(insets.bottom, spacing.sm);
  const layoutRef = useRef({ frame, insetBottom: insets.bottom, bottomPadding });
  layoutRef.current = { frame, insetBottom: insets.bottom, bottomPadding };

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      const duration = e.duration || 250;
      const { frame: f, insetBottom, bottomPadding: pad } = layoutRef.current;
      // Distance from the window bottom to the keyboard's top edge. iOS
      // reports the full keyboard (home-indicator strip included); Android
      // (RN ReactRootView) reports IME height minus the system-bar inset.
      const keyboardInset = e.endCoordinates.height + (Platform.OS === 'android' ? insetBottom : 0);
      const lift = (gapBelow: number) => Math.max(0, keyboardInset - gapBelow - (pad - spacing.sm));
      const root = rootRef.current;
      if (!root) {
        keyboardOffset.value = withTiming(lift(0), { duration });
        return;
      }
      root.measureInWindow((_x, y, _w, h) => {
        const gapBelow = Math.max(0, f.y + f.height - (y + h));
        keyboardOffset.value = withTiming(lift(gapBelow), { duration });
      });
    });
    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      keyboardOffset.value = withTiming(0, { duration: e?.duration || 250 });
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardOffset]);

  useEffect(() => {
    if (recorderPhase !== 'recording') return;
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + RECORDER_TICK_MS / 1000);
      setWaveform((prev) => [...prev.slice(-(MAX_WAVEFORM_BARS - 1)), Math.random() * 0.7 + 0.3]);
    }, RECORDER_TICK_MS);
    return () => clearInterval(interval);
  }, [recorderPhase]);

  const handleSend = () => {
    if (!hasText) return;
    onSend?.(text.trim());
    setText('');
  };

  const handleToggleEmoji = () => {
    if (panelOpen) {
      setPanelOpen(false);
      inputRef.current?.focus();
    } else {
      inputRef.current?.blur();
      setPanelOpen(true);
    }
  };

  const handleInputFocus = () => {
    if (panelOpen) setPanelOpen(false);
  };

  const handleSelectSticker = (item: PickerMediaItem) => {
    onSendSticker?.(item);
    setPanelOpen(false);
  };

  const handleSelectGif = (item: PickerMediaItem) => {
    onSendGif?.(item);
    setPanelOpen(false);
  };

  const handleMicPress = () => {
    setPanelOpen(false);
    inputRef.current?.blur();
    setElapsedSeconds(0);
    setWaveform([]);
    setRecorderPhase('recording');
    onRecordingStart?.();
  };

  const handleStopRecording = () => {
    setRecorderPhase('reviewing');
    onRecordingStop?.();
  };

  const resetRecorderState = () => {
    setRecorderPhase('idle');
    setElapsedSeconds(0);
    setWaveform([]);
    setInternalPreviewPlaying(false);
  };

  const handleDiscardRecording = () => {
    resetRecorderState();
    onDiscardRecording?.();
  };

  const handleTogglePreview = () => {
    if (isPreviewControlled) {
      onTogglePreviewPlayback?.();
    } else {
      setInternalPreviewPlaying((p) => !p);
    }
  };

  const handleSendVoiceNote = () => {
    onSendVoiceNote?.({ duration: formatDuration(elapsedSeconds), waveform });
    resetRecorderState();
  };

  return (
    <View ref={rootRef} testID={testID} collapsable={false}>
      <Animated.View style={keyboardAvoidingStyle}>
        {replyTo && (
          <View testID={subTestID(testID, 'reply')} style={styles.replyBar}>
            <View style={styles.replyAccent} />
            <View style={styles.replyText}>
              <Text style={[typography.labelLg, styles.replySender]} numberOfLines={1}>
                {replyTo.senderName}
              </Text>
              <ReplySnippet content={replyTo.content} />
            </View>
            <Pressable
              testID={subTestID(testID, 'cancel-reply')}
              onPress={onCancelReply}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Cancel reply"
            >
              {({ pressed }) => (
                <X
                  size={iconTokens.sizeMd}
                  strokeWidth={iconTokens.strokeWidth}
                  color={colors.onSurfaceVariant}
                  opacity={pressed ? states.pressedOpacity : 1}
                />
              )}
            </Pressable>
          </View>
        )}
        {recorderPhase !== 'idle' ? (
          <VoiceRecorderPanel
            phase={recorderPhase}
            elapsedSeconds={elapsedSeconds}
            waveform={waveform}
            isPreviewPlaying={isPreviewPlaying}
            onStop={handleStopRecording}
            onTogglePreview={handleTogglePreview}
            onDiscard={handleDiscardRecording}
            onSend={handleSendVoiceNote}
            testID={subTestID(testID, 'recorder')}
          />
        ) : (
          <View style={[styles.base, { paddingBottom: bottomPadding }]}>
            <View style={styles.attachSlot}>
              <IconButton
                icon={Smile}
                onPress={handleToggleEmoji}
                size="lg"
                active={panelOpen}
                label={panelOpen ? 'Show keyboard' : 'Emoji, stickers and GIFs'}
                testID={subTestID(testID, 'emoji')}
              />
            </View>
            {showAttach && (
              <View style={styles.attachSlot}>
                <IconButton icon={Plus} onPress={onAttach} size="lg" label="Attach" testID={subTestID(testID, 'attach')} />
              </View>
            )}
            <TextInput
              ref={inputRef}
              testID={subTestID(testID, 'input')}
              value={text}
              onChangeText={setText}
              onFocus={handleInputFocus}
              placeholder="Message"
              placeholderTextColor={colors.onSurfaceVariant}
              multiline
              style={[typography.bodyLg, styles.input]}
            />
            <Pressable
              onPress={hasText || !showVoiceNote ? handleSend : handleMicPress}
              disabled={!showVoiceNote && !hasText}
              testID={subTestID(testID, hasText || !showVoiceNote ? 'send' : 'mic')}
              accessibilityRole="button"
              accessibilityLabel={hasText || !showVoiceNote ? 'Send message' : 'Record voice message'}
              accessibilityState={{ disabled: !showVoiceNote && !hasText }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.sendButton,
                !showVoiceNote && !hasText && { opacity: states.disabledOpacity },
                pressed && { opacity: states.pressedOpacity },
              ]}
            >
              {hasText || !showVoiceNote ? (
                <Send size={iconTokens.sizeMd} strokeWidth={2} color={colors.onPrimary} />
              ) : (
                <Mic size={iconTokens.sizeMd} strokeWidth={2} color={colors.onPrimary} />
              )}
            </Pressable>
          </View>
        )}

        {panelOpen && (
          <EmojiGifPanel
            onSelectEmoji={(emoji) => setText((prev) => prev + emoji)}
            stickers={stickers}
            gifs={gifs}
            onSelectSticker={handleSelectSticker}
            onSelectGif={handleSelectGif}
            testID={subTestID(testID, 'panel')}
          />
        )}
      </Animated.View>
    </View>
  );
}

function ReplySnippet({ content }: { content: QuotedMessage['content'] }) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const { label, Glyph } = describeQuotedContent(content);
  return (
    <View style={styles.replySnippetRow}>
      {Glyph && <Glyph size={13} strokeWidth={iconTokens.strokeWidth} color={colors.onSurfaceVariant} />}
      <Text style={[typography.bodyMd, styles.replySnippet]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: spacing.marginMobile,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.marginMobile,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  replyAccent: {
    width: 2,
    alignSelf: 'stretch',
    borderRadius: 1,
    backgroundColor: colors.primary,
  },
  replyText: {
    flex: 1,
    gap: 2,
    paddingVertical: 2,
  },
  replySender: {
    color: colors.primary,
  },
  replySnippetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  replySnippet: {
    flexShrink: 1,
    color: colors.onSurfaceVariant,
  },
  attachSlot: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    color: colors.onSurface,
    backgroundColor: colors.surfaceContainer,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    maxHeight: 120,
    minHeight: 44,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
});
