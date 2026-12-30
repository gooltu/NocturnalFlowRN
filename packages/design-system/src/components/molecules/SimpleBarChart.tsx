import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography, useStyles, ThemeColors } from '../../theme';
import { subTestID } from '../../utils';

export interface BarDatum {
  label: string;
  value: number;
  /** The value as it should read ("42%", "$1.2k"). Defaults to `value`. */
  display?: string;
}

export interface SimpleBarChartProps {
  bars: BarDatum[];
  title?: string;
  /** Stable ID for E2E tools, set on the root; bars are `.bar.<i>`. */
  testID?: string;
}

/** Horizontal bars, one per row: label, bar scaled to the largest value,
 * then the value. Plain Views, no chart library. Values below zero draw as
 * an empty bar (the number still shows). */
export function SimpleBarChart({ bars, title, testID }: SimpleBarChartProps) {
  const styles = useStyles(makeStyles);
  const max = Math.max(0, ...bars.map((b) => b.value));
  return (
    <View testID={testID} style={styles.frame}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {bars.map((bar, i) => {
        const share = max > 0 && bar.value > 0 ? bar.value / max : 0;
        const shown = bar.display ?? String(bar.value);
        return (
          <View
            key={i}
            testID={subTestID(testID, 'bar', i)}
            style={styles.row}
            accessible
            accessibilityLabel={`${bar.label}: ${shown}`}
          >
            <Text style={styles.label} numberOfLines={2}>
              {bar.label}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(share * 100, share > 0 ? 2 : 0)}%` }]} />
            </View>
            <Text style={styles.value} numberOfLines={1}>
              {shown}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    frame: {
      alignSelf: 'stretch',
      gap: spacing.sm,
      padding: spacing.md - 4,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.outlineVariant,
      backgroundColor: colors.surfaceContainerLowest,
    },
    title: { ...typography.labelLg, color: colors.onSurface },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    label: { ...typography.labelSm, color: colors.onSurfaceVariant, width: '30%' },
    track: { flex: 1, height: spacing.sm + 2, borderRadius: radius.full, backgroundColor: colors.surfaceContainerHigh, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
    value: { ...typography.labelLg, color: colors.onSurface, minWidth: spacing.xl, textAlign: 'right' },
  });
