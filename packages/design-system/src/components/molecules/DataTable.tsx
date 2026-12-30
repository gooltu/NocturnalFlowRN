import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography, useStyles, ThemeColors } from '../../theme';
import { subTestID } from '../../utils';

export type DataTableAlign = 'left' | 'center' | 'right';

export interface DataTableColumn {
  title: string;
  /** Defaults to right for an all-numeric column, else left. */
  align?: DataTableAlign;
  /** Fixed width in px. Defaults to an estimate from the longest cell. */
  width?: number;
}

export interface DataTableProps {
  columns: DataTableColumn[];
  /** One string per column, per row. */
  rows: string[][];
  /** Draws a cell's content yourself (e.g. inline Markdown). Return a string
   * or `<Text>` nodes; it's placed inside the cell's own `<Text>`. Widths are
   * still estimated from the raw strings. */
  renderCell?: (text: string, row: number, column: number) => React.ReactNode;
  /** Stable ID for E2E tools, set on the root; rows are `.row.<i>`. */
  testID?: string;
}

const MIN_COLUMN = 56;
const MAX_COLUMN = 220;
/** Average Inter advance at bodyMd, plus the cell's own padding. */
const CHAR_WIDTH = 7.4;
const NUMERIC = /^[-+−]?[$€£₹¥]?\s*[\d.,]+\s*(%|[kKmMbB]n?)?$/;

function columnWidth(cells: string[]): number {
  const longest = cells.reduce((n, c) => Math.max(n, ...c.split('\n').map((l) => l.length)), 0);
  return Math.round(Math.min(MAX_COLUMN, Math.max(MIN_COLUMN, longest * CHAR_WIDTH + spacing.md * 2)));
}

const isNumericColumn = (rows: string[][], c: number) =>
  rows.length > 0 && rows.every((r) => !r[c] || NUMERIC.test(r[c].replace(/\*\*/g, '').trim()));

/** A data table: a header row, then rows on alternating fills. Numeric
 * columns right-align. Wider than its container, it scrolls sideways; a
 * long cell wraps inside its column (capped width) rather than stretching it. */
export function DataTable({ columns, rows, renderCell, testID }: DataTableProps) {
  const styles = useStyles(makeStyles);
  const layout = columns.map((col, c) => {
    const numeric = isNumericColumn(rows, c);
    return {
      width: col.width ?? columnWidth([col.title, ...rows.map((r) => r[c] ?? '')]),
      align: col.align ?? (numeric ? 'right' : 'left'),
    };
  });
  const textAlign = (c: number) => layout[c].align;
  const last = columns.length - 1;
  const cellSize = (c: number) =>
    c === last ? { flexBasis: layout[c].width, flexGrow: 1, flexShrink: 0 } : { width: layout[c].width };

  return (
    <View testID={testID} style={styles.frame}>
      {/* The content is at least as wide as the frame, and the last column
          takes any spare room, so header and stripes always reach the edge. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={false} contentContainerStyle={styles.fill}>
        <View style={styles.fill}>
          <View style={[styles.row, styles.headerRow]} accessibilityRole="header">
            {columns.map((col, c) => (
              <View key={c} style={[styles.cell, cellSize(c)]}>
                <Text style={[styles.headerText, { textAlign: textAlign(c) }]}>{col.title}</Text>
              </View>
            ))}
          </View>
          {rows.map((row, r) => (
            <View key={r} testID={subTestID(testID, 'row', r)} style={[styles.row, r % 2 === 1 && styles.stripe]}>
              {columns.map((_, c) => (
                <View key={c} style={[styles.cell, cellSize(c)]}>
                  <Text style={[styles.cellText, { textAlign: textAlign(c) }]}>
                    {renderCell ? renderCell(row[c] ?? '', r, c) : row[c] ?? ''}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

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
    fill: { flexGrow: 1 },
    row: { flexDirection: 'row' },
    headerRow: {
      backgroundColor: colors.surfaceContainerHigh,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.outlineVariant,
    },
    stripe: { backgroundColor: colors.surfaceContainerLow },
    cell: { paddingHorizontal: spacing.md - 4, paddingVertical: spacing.sm, justifyContent: 'center' },
    headerText: { ...typography.labelLg, color: colors.onSurface },
    cellText: { ...typography.bodyMd, color: colors.onSurface },
  });
