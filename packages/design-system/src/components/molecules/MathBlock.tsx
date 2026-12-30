import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { fontFamilies, radius, spacing, typography, useStyles, ThemeColors } from '../../theme';
import { latexToReadable } from '../../utils/latex';

export interface MathBlockProps {
  /** LaTeX source, without the `$$` / `\[` delimiters. */
  tex: string;
  /** Stable ID for E2E tools, set on the root. */
  testID?: string;
}

/** Display maths, set as readable Unicode (`\frac{a}{b}` → `a/b`, `x^2` →
 * `x²`) — see `latexToReadable`. Centred on its own tinted strip; a long
 * equation scrolls sideways rather than wrapping mid-expression. */
export function MathBlock({ tex, testID }: MathBlockProps) {
  const styles = useStyles(makeStyles);
  const readable = useMemo(() => latexToReadable(tex), [tex]);
  return (
    <View testID={testID} style={styles.frame} accessible accessibilityLabel={readable}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Text style={styles.math} selectable>
          {readable}
        </Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    frame: { alignSelf: 'stretch', borderRadius: radius.DEFAULT, backgroundColor: colors.surfaceContainerLowest },
    scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2 },
    math: { ...typography.bodyLg, fontFamily: fontFamilies.interMedium, color: colors.onSurface, textAlign: 'center' },
  });
