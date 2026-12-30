import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography, useStyles, ThemeColors } from '../../theme';
import { subTestID } from '../../utils';

export interface StatTileProps {
  label: string;
  value: string;
  /** A short line under the value ("+12% on last year"). */
  note?: string;
  /** Stable ID for E2E tools, set on the root. */
  testID?: string;
}

/** One key figure: small label, big value, optional note. */
export function StatTile({ label, value, note, testID }: StatTileProps) {
  const styles = useStyles(makeStyles);
  return (
    <View testID={testID} style={styles.tile} accessible accessibilityLabel={`${label}: ${value}${note ? `, ${note}` : ''}`}>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
      <Text style={styles.value} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      {note ? (
        <Text style={styles.note} numberOfLines={2}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

export interface StatGridProps {
  items: { label: string; value: string; note?: string }[];
  /** Stable ID for E2E tools, set on the root; tiles are `.tile.<i>`. */
  testID?: string;
}

/** Key figures as tiles, two to a row (one when there's a single figure). */
export function StatGrid({ items, testID }: StatGridProps) {
  const styles = useStyles(makeStyles);
  return (
    <View testID={testID} style={styles.grid}>
      {items.map((item, i) => (
        <View key={i} style={items.length === 1 ? styles.full : styles.half}>
          <StatTile {...item} testID={subTestID(testID, 'tile', i)} />
        </View>
      ))}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    grid: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    half: { flexGrow: 1, flexBasis: '45%' },
    full: { flexGrow: 1, flexBasis: '100%' },
    tile: {
      flexGrow: 1,
      gap: 2,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md - 4,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.outlineVariant,
      backgroundColor: colors.surfaceContainerLowest,
    },
    label: { ...typography.labelSm, color: colors.onSurfaceVariant },
    value: { ...typography.headlineMd, color: colors.primary },
    note: { ...typography.labelSm, color: colors.onSurfaceVariant },
  });
