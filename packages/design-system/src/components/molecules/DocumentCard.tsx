import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BookOpen,
  ChartColumn,
  Compass,
  Copy,
  Download,
  FileText,
  Forward,
  LucideIcon,
  Mail,
  TriangleAlert,
} from 'lucide-react-native';
import { iconTokens, radius, spacing, states, typography, useStyles, useThemeColors, ThemeColors } from '../../theme';
import { subTestID } from '../../utils';
import { ButtonGhost } from '../atoms/ButtonGhost';
import { ButtonPrimary } from '../atoms/ButtonPrimary';
import { IconButton } from '../atoms/IconButton';
import { ProgressBar } from './ProgressBar';

/** What the document is. Matches the server's `@document` kinds. */
export type DocumentCardKind = 'report' | 'study' | 'letter' | 'data' | 'guide';

/** writing: being written now (shows progress) · done · partial: kept but
 * unfinished · failed: not written (its extra answers were given back) · expired:
 * the stored page is gone and this device has no copy. */
export type DocumentCardStatus = 'writing' | 'done' | 'partial' | 'failed' | 'expired';

/** Where the card sits: on an incoming or outgoing bubble, or on a plain
 * surface (a list, a sheet). Only the panel fill changes. */
export type DocumentCardTone = 'incoming' | 'outgoing' | 'surface';

export interface DocumentCardProps {
  kind: DocumentCardKind;
  title: string;
  /** One or two sentences about the document; cut to two lines. */
  summary?: string;
  status?: DocumentCardStatus;
  /** While writing: the section being written, of how many (null when not known). */
  progress?: { section: number; of: number | null };
  /** Shown on the meta line when finished. */
  sections?: number;
  charts?: number;
  /** Reading time in minutes. */
  readMinutes?: number;
  /** What the document cost, in answers ("Uses 2 answers"). Never tokens or money. */
  answers?: number;
  tone?: DocumentCardTone;
  /** Opens the document, from the Open button and from a tap on the title
   * area, when the document can be opened (done or partial). */
  onOpen?: () => void;
  /** Each action shows as an icon button only when its handler is set. */
  onSendToChat?: () => void;
  onDownload?: () => void;
  onCopy?: () => void;
  /** Shown for a failed document. */
  onRetry?: () => void;
  /** Stable ID for E2E tools. Parts: `.title`, `.summary`, `.meta`,
   * `.progress`, `.preview` (the tappable title area), `.open`, `.send`,
   * `.download`, `.copy`, `.retry`, `.status`. */
  testID?: string;
}

const KINDS: Record<DocumentCardKind, { label: string; icon: LucideIcon }> = {
  report: { label: 'Report', icon: FileText },
  study: { label: 'Study notes', icon: BookOpen },
  letter: { label: 'Letter', icon: Mail },
  data: { label: 'Data', icon: ChartColumn },
  guide: { label: 'Guide', icon: Compass },
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The line under the summary: progress words while writing, otherwise what
 * the document holds and costs. */
export function documentCardMeta({
  status = 'done',
  progress,
  sections,
  charts,
  readMinutes,
  answers,
}: Pick<DocumentCardProps, 'status' | 'progress' | 'sections' | 'charts' | 'readMinutes' | 'answers'>): string {
  if (status === 'writing') {
    if (!progress || progress.section < 1) return 'Writing…';
    return progress.of ? `Writing section ${Math.min(progress.section, progress.of)} of ${progress.of}…` : `Writing section ${progress.section}…`;
  }
  if (status === 'failed') return 'Couldn’t write this document · Answers given back';
  if (status === 'expired') return 'No longer available';
  const parts: string[] = [];
  if (sections) parts.push(plural(sections, 'section', 'sections'));
  if (charts) parts.push(plural(charts, 'chart', 'charts'));
  if (readMinutes) parts.push(`${Math.max(1, Math.round(readMinutes))} min read`);
  if (answers) parts.push(`Uses ${plural(answers, 'answer', 'answers')}`);
  return parts.join(' · ');
}

/** A Jewel AI document in a chat: kind tile and label, title, a two-line
 * summary, a meta line, then Open and the optional actions. While the
 * document is being written it shows a progress bar instead of the actions.
 * Drawn as its own neutral panel (like a page preview), so it reads the same
 * on an incoming bubble, an outgoing bubble or a plain surface. */
export function DocumentCard(props: DocumentCardProps) {
  const {
    kind,
    title,
    summary,
    status = 'done',
    progress,
    tone = 'surface',
    onOpen,
    onSendToChat,
    onDownload,
    onCopy,
    onRetry,
    testID,
  } = props;
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const id = (part: string) => subTestID(testID, part);
  const k = KINDS[kind] ?? KINDS.report;
  const KindIcon = status === 'failed' ? TriangleAlert : k.icon;
  const openable = status === 'done' || status === 'partial';
  const meta = documentCardMeta(props);
  const fill =
    tone === 'incoming' ? colors.surfaceContainerHigh : tone === 'outgoing' ? colors.surfaceContainerLowest : colors.surfaceContainer;
  const accent = status === 'failed' ? colors.error : status === 'expired' ? colors.onSurfaceVariant : colors.primary;
  const fraction = progress && progress.of ? Math.max(0.05, (progress.section - 0.5) / progress.of) : 0.08;

  const badge = status === 'partial' ? 'Unfinished' : status === 'writing' ? 'Writing' : null;

  const a11y = `${k.label}: ${title}. ${meta}`;
  const info = (
    <>
      <View style={styles.head}>
        <View style={[styles.tile, { backgroundColor: colors.primaryContainer }]}>
          <KindIcon size={iconTokens.sizeMd} strokeWidth={iconTokens.strokeWidth} color={colors.onPrimaryContainer} />
        </View>
        <Text style={[styles.kind, { color: accent }]} numberOfLines={1}>
          {k.label}
        </Text>
        {badge && (
          <View testID={id('status')} style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        )}
      </View>
      <Text testID={id('title')} style={[styles.title, status === 'expired' && styles.dim]} numberOfLines={2}>
        {title}
      </Text>
      {!!summary && (
        <Text testID={id('summary')} style={[styles.summary, status === 'expired' && styles.dim]} numberOfLines={2}>
          {summary}
        </Text>
      )}
      {status === 'writing' ? (
        <View testID={id('progress')} style={styles.progress}>
          <ProgressBar progress={fraction} />
          <Text testID={id('meta')} style={styles.meta} accessibilityLiveRegion="polite">
            {meta}
          </Text>
        </View>
      ) : (
        !!meta && (
          <Text testID={id('meta')} style={[styles.meta, status === 'failed' && { color: colors.error }]} numberOfLines={2}>
            {meta}
          </Text>
        )
      )}
    </>
  );

  // The text part opens the document; the buttons sit beside it, never inside
  // it, so each stays its own control for screen readers (and valid HTML on web).
  const infoBlock =
    openable && onOpen ? (
      <Pressable
        testID={id('preview')}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        accessibilityHint="Opens the document"
        style={({ pressed }) => [styles.info, pressed && { opacity: states.pressedOpacity }]}
      >
        {info}
      </Pressable>
    ) : (
      <View accessible={status !== 'writing'} accessibilityLabel={a11y} style={styles.info}>
        {info}
      </View>
    );

  return (
    <View testID={testID} style={[styles.panel, { backgroundColor: fill }]}>
      {infoBlock}
      {openable && (onOpen || onSendToChat || onDownload || onCopy) && (
        <View style={styles.actions}>
          {onOpen && (
            <View style={styles.open}>
              <ButtonPrimary label="Open" onPress={onOpen} testID={id('open')} />
            </View>
          )}
          <View style={styles.icons}>
            {onSendToChat && <IconButton icon={Forward} label="Send to chat" onPress={onSendToChat} testID={id('send')} />}
            {onDownload && <IconButton icon={Download} label="Download PDF" onPress={onDownload} testID={id('download')} />}
            {onCopy && <IconButton icon={Copy} label="Copy text" onPress={onCopy} testID={id('copy')} />}
          </View>
        </View>
      )}
      {status === 'failed' && onRetry && (
        <View style={styles.actions}>
          <ButtonGhost label="Try again" onPress={onRetry} testID={id('retry')} />
        </View>
      )}
    </View>
  );
}

const TILE = 32;

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    panel: {
      alignSelf: 'stretch',
      gap: spacing.xs + 2,
      padding: spacing.md - 4,
      borderRadius: radius.md,
    },
    info: { gap: spacing.xs + 2 },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    tile: { width: TILE, height: TILE, borderRadius: radius.DEFAULT, alignItems: 'center', justifyContent: 'center' },
    kind: { ...typography.labelSm, flexShrink: 1, textTransform: 'uppercase', letterSpacing: 0.6 },
    badge: {
      marginLeft: 'auto',
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceContainerHighest,
    },
    badgeText: { ...typography.labelSm, color: colors.onSurfaceVariant },
    title: { ...typography.headlineMd, fontSize: 18, lineHeight: 24, color: colors.onSurface },
    summary: { ...typography.bodyMd, color: colors.onSurfaceVariant },
    meta: { ...typography.labelSm, color: colors.onSurfaceVariant },
    dim: { opacity: 0.6 },
    progress: { gap: spacing.xs + 2, marginTop: spacing.xs },
    actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
    open: { flexGrow: 1 },
    icons: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xs },
  });
