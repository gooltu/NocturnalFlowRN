import React from 'react';
import { typography } from '../../../../theme';
import { MessageDirection, TextMessageContent } from '../types';
import { CollapsibleText } from './CollapsibleText';

export {
  LONG_TEXT_COLLAPSED_LENGTH,
  LONG_TEXT_COLLAPSED_LINES,
  collapsedTextPreview,
} from './CollapsibleText';

export interface TextContentProps {
  direction: MessageDirection;
  content: TextMessageContent;
  /** E2E ID, derived by the parent bubble. The "Show more" link is
   * `<testID>.more`. */
  testID?: string;
}

/** Message body text. Long messages (see `TextMessageContent.collapsedLength`)
 * render as a preview plus a "Show more" link that expands to the whole
 * message (see `CollapsibleText`). */
export function TextContent({ direction, content, testID }: TextContentProps) {
  const { kind: _kind, ...options } = content;
  return (
    <CollapsibleText
      {...options}
      direction={direction}
      textStyle={typography.bodyLg}
      expandHint="Shows the whole message"
      testID={testID}
    />
  );
}
