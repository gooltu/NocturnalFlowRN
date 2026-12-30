import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Info, Lightbulb, LucideIcon, OctagonAlert, CircleAlert, TriangleAlert } from 'lucide-react-native';
import { iconTokens, radius, spacing, typography, useStyles, useThemeColors, ThemeColors } from '../../theme';
import { subTestID } from '../../utils';

/** The GitHub alert set: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`. */
export type CalloutVariant = 'note' | 'tip' | 'important' | 'warning' | 'caution';

export interface CalloutProps {
  variant?: CalloutVariant;
  /** Defaults to the variant's name ("Note", "Tip", …). */
  title?: string;
  /** The body: text or any blocks. */
  children?: React.ReactNode;
  /** Stable ID for E2E tools, set on the root; the title is `.title`. */
  testID?: string;
}

const config = (colors: ThemeColors): Record<CalloutVariant, { color: string; icon: LucideIcon; title: string }> => ({
  note: { color: colors.onSurfaceVariant, icon: Info, title: 'Note' },
  tip: { color: colors.success, icon: Lightbulb, title: 'Tip' },
  important: { color: colors.primary, icon: CircleAlert, title: 'Important' },
  warning: { color: colors.warning, icon: TriangleAlert, title: 'Warning' },
  caution: { color: colors.error, icon: OctagonAlert, title: 'Caution' },
});

/** A highlighted aside: tinted left rule, icon and title in the variant's
 * colour, body below. Same visual language as `Toast`, but static and part
 * of the content. The variant is carried by icon and title, not colour alone. */
export function Callout({ variant = 'note', title, children, testID }: CalloutProps) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  const c = config(colors)[variant];
  const Icon = c.icon;
  return (
    <View testID={testID} style={[styles.frame, { borderLeftColor: c.color }]}>
      <View style={styles.titleRow}>
        <Icon size={iconTokens.sizeSm} strokeWidth={iconTokens.strokeWidth} color={c.color} />
        <Text testID={subTestID(testID, 'title')} style={[styles.title, { color: c.color }]}>
          {title ?? c.title}
        </Text>
      </View>
      {typeof children === 'string' ? <Text style={styles.body}>{children}</Text> : children}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    frame: {
      alignSelf: 'stretch',
      gap: spacing.xs,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md - 4,
      borderLeftWidth: 3,
      borderRadius: radius.DEFAULT,
      backgroundColor: colors.surfaceContainerLowest,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
    title: { ...typography.labelLg, flexShrink: 1 },
    body: { ...typography.bodyMd, color: colors.onSurface },
  });
