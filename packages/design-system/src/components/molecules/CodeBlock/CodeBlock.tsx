import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, Copy } from 'lucide-react-native';
import { iconTokens, radius, spacing, states, typography, useStyles, useThemeColors, ThemeColors } from '../../../theme';
import { subTestID } from '../../../utils';
import { CodeTokenKind, highlightCode } from './highlight';

export interface CodeBlockProps {
  code: string;
  /** Fence language (`ts`, `python`, …). Shown as the label and picks the
   * highlighting; omit for plain text. */
  language?: string;
  /** Shows a Copy button that calls this with the code. The package has no
   * clipboard of its own: pass e.g. `expo-clipboard`'s `setStringAsync`. */
  onCopy?: (code: string) => void;
  /** Still streaming in: the copy button waits until it's complete. */
  open?: boolean;
  /** Stable ID for E2E tools, set on the root; derives `.copy` and `.code`. */
  testID?: string;
}

/** How long "Copied" shows after a copy. */
const COPIED_MS = 2000;

/** A fenced code block: language label and Copy button on a header strip,
 * then the code in the platform monospace face, lightly highlighted. Long
 * lines scroll sideways instead of wrapping, so indentation stays readable. */
export function CodeBlock({ code, language, onCopy, open, testID }: CodeBlockProps) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const tokens = useMemo(() => highlightCode(code, language), [code, language]);
  const tint: Record<CodeTokenKind, string> = {
    plain: colors.onSurface,
    keyword: colors.codeKeyword,
    string: colors.codeString,
    number: colors.codeNumber,
    comment: colors.codeComment,
  };
  const showCopy = !!onCopy && !open;
  const label = language ? language.toLowerCase() : 'code';
  const Glyph = copied ? Check : Copy;

  return (
    <View testID={testID} style={styles.frame}>
      <View style={styles.header}>
        <Text style={styles.language} numberOfLines={1}>
          {label}
        </Text>
        {showCopy && (
          <Pressable
            testID={subTestID(testID, 'copy')}
            accessibilityRole="button"
            accessibilityLabel={copied ? 'Copied' : 'Copy code'}
            hitSlop={COPY_HIT_SLOP}
            onPress={() => {
              onCopy!(code);
              setCopied(true);
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => setCopied(false), COPIED_MS);
            }}
            style={({ pressed }) => [styles.copy, pressed && { opacity: states.pressedOpacity }]}
          >
            <Glyph size={iconTokens.sizeSm} strokeWidth={iconTokens.strokeWidth} color={colors.onSurfaceVariant} />
            <Text style={styles.copyLabel}>{copied ? 'Copied' : 'Copy'}</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Text testID={subTestID(testID, 'code')} style={styles.code} selectable>
          {tokens.map((t, i) =>
            t.kind === 'plain' ? (
              t.text
            ) : (
              <Text key={i} style={[{ color: tint[t.kind] }, t.kind === 'comment' && styles.comment]}>
                {t.text}
              </Text>
            ),
          )}
        </Text>
      </ScrollView>
    </View>
  );
}

/** The copy row is 20pt tall; this brings the target to 44pt. */
const COPY_HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    frame: {
      alignSelf: 'stretch',
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.outlineVariant,
      backgroundColor: colors.surfaceContainerLowest,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      backgroundColor: colors.surfaceContainerHigh,
    },
    language: { ...typography.labelSm, color: colors.onSurfaceVariant, flexShrink: 1 },
    copy: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    copyLabel: { ...typography.labelSm, color: colors.onSurfaceVariant },
    scroll: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 4 },
    code: { ...typography.code, color: colors.onSurface },
    comment: { fontStyle: 'italic' },
  });
