import React from 'react';
import { typography } from '../../../../theme';
import { CollapsibleTextOptions, MessageDirection } from '../types';
import { CollapsibleText } from './CollapsibleText';

export interface CaptionProps {
  direction: MessageDirection;
  text: string;
  /** The content's `CollapsibleTextOptions` (collapse fields and links). */
  options?: CollapsibleTextOptions;
  /** E2E ID, derived by the parent bubble (`.caption`). The "Show more" link
   * is `<testID>.more`. */
  testID?: string;
}

/** A media caption (`imageGroup`, `textImage`, `video`). Long captions
 * collapse behind "Show more" exactly like long message text. It sits in the
 * caption strip, outside the media's tap target, so the link never opens the
 * photo or video. */
export function Caption({ direction, text, options, testID }: CaptionProps) {
  return (
    <CollapsibleText
      direction={direction}
      text={text}
      textStyle={typography.bodyMd}
      expandHint="Shows the whole caption"
      collapsedLength={options?.collapsedLength}
      collapsedLines={options?.collapsedLines}
      defaultExpanded={options?.defaultExpanded}
      onExpand={options?.onExpand}
      links={options?.links}
      onPressLink={options?.onPressLink}
      onLongPressLink={options?.onLongPressLink}
      testID={testID}
    />
  );
}
