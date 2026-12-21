import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, spacing, states, typography, useStyles, ThemeColors } from '../../theme';
import { subTestID } from '../../utils';
import { SVGImageIcon, SVGIconName } from './SVGImageIcon';

export interface ButtonPrimaryProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** Optional full-colour SVG art (same set as `SVGImageIcon`) rendered beside
   * the label, e.g. a reward count with its `diamond`. */
  icon?: SVGIconName;
  /** Which side of the label the icon sits on. Defaults to `'trailing'`. */
  iconPosition?: 'leading' | 'trailing';
  /** Icon box size in px. Defaults to the `labelLg` line height. */
  iconSize?: number;
  /** Stable ID for E2E tools (Maestro/Detox); forwarded to the root element. */
  testID?: string;
}

/** Primary CTA: `primary` fill, `on-primary` text, subtle inner glow for a tactile
 * raised look. Pressed/disabled states apply opacity per the states tokens. */
export function ButtonPrimary({
  label,
  onPress,
  disabled,
  icon,
  iconPosition = 'trailing',
  iconSize = DEFAULT_ICON_SIZE,
  testID,
}: ButtonPrimaryProps) {
  const styles = useStyles(makeStyles);
  const text = <Text style={[typography.labelLg, styles.label]}>{label}</Text>;
  const iconNode = icon ? (
    <SVGImageIcon icon={icon} size={iconSize} testID={subTestID(testID, 'icon')} />
  ) : null;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [
        styles.base,
        disabled && { opacity: states.disabledOpacity },
        !disabled && pressed && { opacity: states.pressedOpacity },
      ]}
    >
      <View pointerEvents="none" style={styles.innerGlow} />
      {icon ? (
        <View style={styles.row}>
          {iconPosition === 'leading' && iconNode}
          {text}
          {iconPosition === 'trailing' && iconNode}
        </View>
      ) : (
        text
      )}
    </Pressable>
  );
}

const DEFAULT_ICON_SIZE = typography.labelLg.lineHeight ?? 16;

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  base: {
    backgroundColor: colors.primary,
    borderRadius: radius.DEFAULT,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  innerGlow: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.DEFAULT,
    borderWidth: 0.5,
    borderColor: colors.buttonGlow,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    color: colors.onPrimary,
  },
});
