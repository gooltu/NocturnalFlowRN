import React from 'react';
import { Play } from 'lucide-react-native';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { subTestID } from '../../../../utils';
import { iconTokens, radius, spacing, states, typography, useThemeColors, useStyles, ThemeColors } from '../../../../theme';
import { GRID_GUTTER, SCRIM_OPACITY } from '../bubbleTheme';
import type { MediaTile } from '../types';
import { MediaBadge, MediaScrim } from './MediaChrome';

const absoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};

export interface ImageGridProps {
  tiles: MediaTile[];
  onPressItem?: (index: number) => void;
  /** E2E base ID; each tile gets `<testID>.tile.<index>`, and a video tile's
   * play glyph `<testID>.tile.<index>.video`. */
  testID?: string;
}

const MAX_TILES = 4;

/** Photo and video grid inside a media bubble. Four or more items render as a
 * 2×2 with a `+N` badge on the last tile; three render as a row plus a
 * full-width tile; two as a single row. A video tile carries a small play
 * glyph and its duration badge, bottom-right, unless the `+N` scrim covers
 * it. Outer corners come from the bubble's own clipping. */
export function ImageGrid({ tiles, onPressItem, testID }: ImageGridProps) {
  const styles = useStyles(makeStyles);
  const visible = tiles.slice(0, MAX_TILES);
  const overflow = tiles.length - visible.length;
  const rows: MediaTile[][] =
    visible.length === 3
      ? [visible.slice(0, 2), visible.slice(2)]
      : [visible.slice(0, 2), visible.slice(2, 4)].filter((r) => r.length > 0);

  let index = -1;

  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((tile) => {
            index += 1;
            const tileIndex = index;
            const covered = tileIndex === visible.length - 1 && overflow > 0;
            const isVideo = tile.kind === 'video';
            return (
              <Pressable
                key={tileIndex}
                testID={subTestID(testID, 'tile', tileIndex)}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
                onPress={onPressItem ? () => onPressItem(tileIndex) : undefined}
                disabled={!onPressItem}
                accessibilityRole={onPressItem ? 'imagebutton' : 'image'}
                accessibilityLabel={`${isVideo ? 'Video' : 'Photo'} ${tileIndex + 1} of ${tiles.length}`}
              >
                <Image source={tile.source} style={styles.image} resizeMode="cover" />
                {isVideo && (
                  <>
                    <TilePlay
                      hidden={covered}
                      testID={subTestID(testID, 'tile', tileIndex, 'video')}
                    />
                    {!!tile.duration && !covered && (
                      <View style={styles.durationBadge} pointerEvents="none">
                        <MediaBadge label={tile.duration} />
                      </View>
                    )}
                  </>
                )}
                {covered && (
                  <>
                    <MediaScrim />
                    <View style={styles.overflowWrap} pointerEvents="none">
                      <Text style={[typography.headlineMd, styles.overflowLabel]}>
                        {`+${overflow}`}
                      </Text>
                    </View>
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** The play mark on a video tile: a smaller take on the single-video
 * `PlayHalo`, sized for a quarter of the bubble. With `hidden` (the `+N`
 * scrim covers the tile) only its empty layer stays, so the tile keeps its
 * `.video` ID. */
function TilePlay({ hidden, testID }: { hidden?: boolean; testID?: string }) {
  const colors = useThemeColors();
  const styles = useStyles(makeStyles);
  return (
    <View testID={testID} style={styles.playWrap} pointerEvents="none">
      {!hidden && (
        <>
          <View style={styles.playHalo} />
          <Play
            size={14}
            strokeWidth={iconTokens.strokeWidth}
            color={colors.onSurface}
            fill={colors.onSurface}
          />
        </>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  grid: {
    gap: GRID_GUTTER,
  },
  row: {
    flexDirection: 'row',
    gap: GRID_GUTTER,
  },
  tile: {
    flex: 1,
    aspectRatio: 4 / 3,
    overflow: 'hidden',
  },
  pressed: {
    opacity: states.pressedOpacity,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overflowWrap: {
    ...absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overflowLabel: {
    color: colors.onSurface,
  },
  playWrap: {
    ...absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playHalo: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainerLowest,
    opacity: SCRIM_OPACITY,
  },
  durationBadge: {
    position: 'absolute',
    right: spacing.xs + 2,
    bottom: spacing.xs + 2,
  },
});
