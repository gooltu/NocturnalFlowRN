# CLAUDE.md — @nocturnalflow/design-system

Guidance for Claude Code (or any LLM) when using this package **as a dependency** in a consuming
app. This file lives inside the package itself so it travels with it — whether linked via npm
workspaces (in-repo) or `file:../path/to/NocturnalFlowRN/packages/design-system` (cross-repo) —
and is visible to an LLM working in the consumer, not just in this repo.

If you're editing the package's own source, see the root `CLAUDE.md` of NocturnalFlowRN instead —
it documents the internal conventions (styling pattern, folder layout, `designsys.md` spec). This
file is the *consumer-facing* API reference.

## Setup a consuming app needs

1. Add the dependency — either an npm workspace entry (`"@nocturnalflow/design-system": "*"` if
   inside this monorepo) or `"@nocturnalflow/design-system": "file:../NocturnalFlowRN/packages/design-system"`
   in a separate repo — then `npm install`. Metro resolves both the same way (auto-detected for
   npm workspaces on Expo SDK 52+, and for `file:` links generally); no `metro.config.js` changes
   needed.
2. The package only declares `peerDependencies` (see `package.json`) — the consumer must have
   these installed directly: `react`, `react-native`, `expo`, `expo-blur`, `expo-font`,
   `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`,
   `react-native-svg`, `react-native-safe-area-context`, `expo-haptics`, `rn-emoji-keyboard`,
   `lucide-react-native`,
   `@expo-google-fonts/inter`, `@expo-google-fonts/plus-jakarta-sans`. Install with
   `npx expo install <pkg>`, not plain `npm install` — it resolves the SDK-matched version.
3. Wrap the app root in `GestureHandlerRootView`, then `ThemeProvider`, then `SafeAreaProvider`
   (`GestureHandlerRootView` outermost — gestures silently do nothing without it, no error thrown;
   `SafeAreaProvider` must be outermost of anything reading safe-area insets), and gate first
   render on `useAppFonts()`:
   ```tsx
   import { ThemeProvider, useAppFonts } from '@nocturnalflow/design-system';
   import { GestureHandlerRootView } from 'react-native-gesture-handler';
   import { SafeAreaProvider } from 'react-native-safe-area-context';

   export default function App() {
     return (
       <GestureHandlerRootView style={{ flex: 1 }}>
         <ThemeProvider>
           <SafeAreaProvider>
             <RootContent />
           </SafeAreaProvider>
         </ThemeProvider>
       </GestureHandlerRootView>
     );
   }

   function RootContent() {
     const [fontsLoaded] = useAppFonts();
     if (!fontsLoaded) return null;
     // ... render real UI
   }
   ```
4. Everything is imported from the single flat barrel — there is no subpath structure:
   ```ts
   import { useThemeColors, ButtonPrimary, Header, MessageBubble } from '@nocturnalflow/design-system';
   ```

## The one rule that matters most

**Never hardcode a color, spacing value, or font.** Every visual token comes from this package's
theme system. Get colors via `useThemeColors()` (or the fuller `useTheme()`), spacing/radius from
the `spacing`/`radius` exports, text styles from `typography`. This is what makes the light/dark
theme swap (`toggleTheme()`) work for free — a component that hardcodes `#1b1c1c` or `padding: 16`
breaks it silently.

The dominant styling pattern in every component built with this package:
```tsx
import { useStyles, ThemeColors, spacing, typography } from '@nocturnalflow/design-system';
import { StyleSheet } from 'react-native';

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: { backgroundColor: colors.surfaceContainer, padding: spacing.md },
  title: { ...typography.headlineMd, color: colors.onSurface },
});

function MyScreen() {
  const styles = useStyles(makeStyles); // memoized, rebuilds on theme change
  // ...
}
```
`makeStyles` must be a module-level constant (not redefined per render) — `useStyles` uses it as a
memo dependency.

## Theme hooks (`ThemeProvider.tsx`)

- `useTheme()` → `{ themeName, colors, setTheme(name), toggleTheme() }` — full context.
- `useThemeColors()` → just `colors` (`ThemeColors`), the common case.
- `useStyles<T>(makeStyles: (colors: ThemeColors) => T)` → memoized `StyleSheet` from a
  module-level factory.
- `<ThemeProvider initialTheme="dark">` — optional prop, defaults to `'dark'`.

## Theme tokens

- `spacing` — 4px grid: `xs=4 sm=8 md=16 lg=24 xl=32 xxl=48 xxxl=64`, plus `marginMobile=8`,
  `gutterChat=12`.
- `radius` — `sm=4 DEFAULT=8 md=12 lg=16 xl=24 full=9999`.
- `typography` — `Record<TypographyToken, TextStyle>` with keys `headlineLg`, `headlineLgMobile`,
  `headlineMd`, `bodyLg`, `bodyMd`, `labelLg`, `labelSm`. Spread into a style array/object; already
  carries `fontFamily`/`fontSize`/`lineHeight`(/`letterSpacing` on labels).
- `fontFamilies` — raw family-name strings (`jakartaBold`, `jakartaSemiBold`, `interRegular`,
  `interMedium`, `interSemiBold`, and `mono`, the platform monospace face) if you need one outside
  `typography`. `typography.code` is the code style (mono, 13/20).
- `states` — `pressedOpacity=0.7`, `disabledOpacity=0.38`, `pressedScale=0.97`. Apply as inline
  style-array entries on press/disabled, never `:hover` or color-alone.
- `iconTokens` — for sizing `lucide-react-native` icons directly: `strokeWidth=2`, `sizeSm=16`,
  `sizeMd=20`, `sizeLg=24`.
- `duration` / `easing` — Reanimated timing tokens (`instant/fast/standard/slow`,
  `standard/decelerate/accelerate` bezier curves).
- `ThemeColors` — type of the full color-token map (~60 keys: `surface*`, `onSurface*`, `primary*`,
  `secondary*`, `tertiary*`, `error*`, semantic tokens like `presenceOnline`, `readReceipt`,
  `buttonGlow`, `backdrop`, `headerScrim`, `navBar`, `navActive`, and the code-only syntax colours
  `codeKeyword`/`codeString`/`codeNumber`/`codeComment`). Never import `colors.ts`
  directly or reference a hex value — always go through a `ThemeColors` instance.

## Component index

Atoms — small, single-purpose, no sub-component composition:

| Component | Key props | Notes |
|---|---|---|
| `Avatar` | `source?`, `initials?`, `size=48`, `presence?: 'online'\|'offline'\|'none'` | Falls back to initials on `primaryContainer` when no `source`. |
| `ButtonPrimary` | `label`, `onPress?`, `disabled?`, `icon?: SVGIconName`, `iconPosition?: 'leading'\|'trailing'` (default `'trailing'`), `iconSize?` (default 16, the `labelLg` line height) | Filled CTA, 44px min height. With `icon`, renders the label and the SVG art in a row (`spacing.xs` gap). |
| `ButtonGhost` | same as `ButtonPrimary` | Outlined, transparent fill. `<ButtonGhost label="25" icon="diamond" />` → "25" then the diamond inside the border. |
| `IconButton` | `icon: LucideIcon`, `onPress?`, `variant?: 'plain'\|'filled'`, `size?: 'sm'\|'md'\|'lg'`, `active?`, `disabled?` | Always hit-slops up to a 44×44 target regardless of visual icon size. |
| `ImageIcon` | `source`, `size=40`, `tile?`, `onPress?`, `label?`, `disabled?` | Raster (PNG) art for game/reward affordances — **not** for functional glyphs. |
| `SVGImageIcon` | `icon: SVGIconName`, `size=40`, `tile?`, `onPress?`, `label?`, `disabled?` | Vector counterpart to `ImageIcon`, `react-native-svg`-backed. `SVGIconName` = `'coin'\|'diamond'\|'j3'..'j17'\|'logo'\|'xp'`. |
| `InputField` | extends `TextInputProps` + `icon?: LucideIcon` | Search/chat text input. |
| `ReactionPill` | `emoji`, `count`, `active?`, `onPress?` | Small chip, meant to anchor to a bubble's bottom edge. |
| `SystemLabel` | `text` | Centered, muted, non-interactive pill — inline group-system events ("Alice added Bob") and date-section dividers ("Today", "8/9/2026") in a message list. Not part of `MessageBubble`; drop it in as its own list item, same as `ReactionPill`. |
| `DeliveryStatus` | `status: 'pending'\|'sent'\|'delivered'\|'seen'`, `size=14`, `tone?: 'default'\|'onAccent'` | `'pending'` (not yet submitted to the server) renders a clock glyph in place of the ticks. Use `tone="onAccent"` when drawn on a `primaryContainer` fill (e.g. inside an outgoing bubble). |
| `UnreadBadge` | `count` | Renders `null` when `count <= 0`; caps display at `"99+"`. |

Molecules — composed from atoms:

| Component | Key props | Notes |
|---|---|---|
| `MessageBubble` | see below | **The** message-bubble component — read its section before using any of the others. |
| `ChatListItem` | `name`, `snippet`, `timestamp`, `avatarSource?`, `avatarInitials`, `presence?`, `unreadCount?`, `onPress?` | One row of a chat list. |
| `TypingIndicator` | *(none)* | Three-dot pulse loop. |
| `ProgressBar` | `progress` (0–1), `label?`, `value?` | Also used bare (no label/value) inside `Header`'s gamebar. |
| `MediaBubble` | `source`, `caption?`, `timestamp`, `variant?: 'incoming'\|'outgoing'`, `icon?: SVGIconName` | Standalone image bubble. Superseded by `MessageBubble` `content.kind: 'image'/'textImage'` for chat-thread use — keep for other one-off image-bubble needs. |
| `VoiceNote` | `duration`, `variant?`, `waveform?: number[]`, `icon?: SVGIconName` | Standalone voice-note bubble. Superseded by `MessageBubble` `content.kind: 'voice'` for chat-thread use. |
| `MarkdownMessage` | `text`, `tone?: 'incoming'\|'outgoing'\|'surface'` (default `'surface'`), `onLinkPress?(url)`, `onCopyCode?(code)`, `selectable?` | Renders Markdown (an AI answer): **bold**/*italic*/~~strike~~/`code`/links/inline maths, headings, nested and task lists, quotes, callouts (`> [!NOTE\|TIP\|IMPORTANT\|WARNING\|CAUTION]`), fenced code → `CodeBlock`, pipe tables → `DataTable` (+ `SimpleBarChart` when it's a label column and 3–12 numbers), `$$…$$`/`\[…\]` → `MathBlock`, ```` ```stats ```` (`Label: value (note)` lines) → `StatGrid`, ```` ```chart ```` (`Label: number` lines, optional `title:`) → `SimpleBarChart`, `---`. Safe on half-streamed text: re-render on every piece. Helpers: `parseMarkdown`, `parseInline`, `hasWideBlocks`, `markdownToPlainText` (for copy/previews), and `latexToReadable` (utils). In a thread use `MessageBubble` `content.kind: 'markdown'` instead. |
| `CodeBlock` | `code`, `language?`, `onCopy?(code)`, `open?` | Language label + Copy (shown when `onCopy` is set and `open` isn't) on a header strip; monospace body, light highlighting (`highlightCode`), scrolls sideways. No clipboard inside: pass e.g. `expo-clipboard`. |
| `DataTable` | `columns: {title, align?, width?}[]`, `rows: string[][]`, `renderCell?` | Header row + striped rows, numeric columns right-align, widths estimated from content (56–220), scrolls sideways. |
| `DocumentCard` | `kind: 'report'\|'study'\|'letter'\|'data'\|'guide'`, `title`, `summary?`, `status?: 'writing'\|'done'\|'partial'\|'failed'\|'expired'` (default `'done'`), `progress?: {section, of}`, `sections?`, `charts?`, `readMinutes?`, `answers?`, `tone?: 'incoming'\|'outgoing'\|'surface'`, `onOpen?`, `onSendToChat?`, `onDownload?`, `onCopy?`, `onRetry?` | A Jewel AI document: kind tile and label, title (2 lines), summary (2 lines), a meta line ("6 sections · 3 charts · 4 min read · Uses 2 answers"), then Open (`ButtonPrimary`) and icon buttons for each handler given. `writing` shows a `ProgressBar` and "Writing section 3 of 6…"; `partial` adds an "Unfinished" badge; `failed` shows a retry; `expired` dims it. With `onOpen`, a done or partial card also opens from a tap on its title area; the buttons sit beside that area, never inside it. Its own neutral panel, so it reads the same on either bubble. Cost is always in answers, never tokens or money. `documentCardMeta(props)` gives the meta line. In a thread use `MessageBubble` `content.kind: 'aiDocument'`. |
| `Callout` | `variant?: 'note'\|'tip'\|'important'\|'warning'\|'caution'`, `title?`, `children` | Tinted left rule + icon + title, body below. Static content, unlike `Toast`. |
| `StatTile` / `StatGrid` | `label`, `value`, `note?` / `items` | Key figures as tiles, two per row. |
| `SimpleBarChart` | `bars: {label, value, display?}[]`, `title?` | Horizontal bars scaled to the largest value; plain Views. |
| `MathBlock` | `tex` | Display maths as readable Unicode (`latexToReadable`: `\frac{a}{b}`→`a/b`, `x^2`→`x²`, Greek, operators). Not typeset: there is no KaTeX/MathJax. |
| `ReplyPreview` | `senderName`, `snippet` | Standalone quoted-reply block. Superseded by `MessageBubble`'s `replyTo` prop (nested reply) for chat-thread use — this stays useful above a composer, before send. |

Organisms — screen-level regions:

| Component | Key props | Notes |
|---|---|---|
| `Header` | `title`, `subtitle?`, `presence?`, `onBack?`, `showBack?`, `onIdentityPress?: () => void`, `avatar?: {source?, initials?}`, `actions?: HeaderAction[]`, `gamebar?: {level, xpCurrent, xpMax}`, `rightSlot?: ReactNode` | Fully prop-driven — nothing is implied by context. Pass `title` alone for a list-screen header; add `onBack`+`avatar`+`presence`+`subtitle` for a conversation header. `onIdentityPress` makes the avatar and the title/subtitle block one shared tap target (e.g. navigate to a profile screen) — omit to leave both inert. `HeaderAction = { key, label, icon? XOR image?, onPress?, active?, disabled? }`. `rightSlot` replaces `actions` entirely when supplied. There is intentionally no separate "GameHeader" — the gamebar is one optional prop. |
| `ChatInputBar` | `onSend?: (text: string) => void`, `onAttach?: () => void`, `replyTo?: QuotedMessage`, `onCancelReply?: () => void`, `stickers?: MediaSearchState`, `gifs?: MediaSearchState`, `onSendSticker?: (item: PickerMediaItem) => void`, `onSendGif?: (item: PickerMediaItem) => void`, `onSendVoiceNote?: (result: {duration: string; waveform: number[]}) => void`, `onRecordingStart?: () => void`, `onRecordingStop?: () => void`, `onDiscardRecording?: () => void`, `previewPlaying?: boolean`, `onTogglePreviewPlayback?: () => void`, `keyboardOffset?: SharedValue<number>`, `showAttach?: boolean` (default `true`), `showVoiceNote?: boolean` (default `true`) | Composer. `showAttach={false}` drops the + button; `showVoiceNote={false}` drops the mic and recorder, so the round button is always Send (disabled while the field is empty) — for conversations that take text only. Rides the keyboard by itself (animated translateY, not `KeyboardAvoidingView`) and lands flush on top of it whatever sits below it (a bottom `SafeAreaView` edge, tab bar): don't also wrap it in `KeyboardAvoidingView`. If the screen also needs to make room (e.g. shrink the message list), pass `keyboardOffset={useSharedValue(0)}` and use that same value; don't derive it from raw `Keyboard` event height, which over-counts bottom insets. Passing `replyTo` shows a reply bar (quoted sender + snippet/glyph via `describeQuotedContent`, close button) above the input row — pair with a bubble's `onSwipeReply` (see below) and clear it in `onSend`. A leading emoji-face button toggles a fixed-height (320) Emoji/Sticker/GIF panel *in place of* the native keyboard (ref-based blur/focus, no `react-native-keyboard-controller` needed) — Emoji is a bundled Unicode grid (tap inserts into the text field), Sticker/GIF are network-backed (tap sends immediately via `onSendSticker`/`onSendGif`, then the panel closes). The mic button (shown when the text field is empty) opens a record → stop → review → send flow in place of the composer row — see the voice-recorder section below. See `MediaSearchState`/`PickerMediaItem` below. |
| `AttachmentSheet` | `visible`, `onClose`, `onSelect?: (kind: 'photos'\|'camera'\|'file'\|'audio') => void` | Bottom sheet, top-only rounded corners. |
| `EmptyState` | `icon?: LucideIcon` (defaults to `MessageCircle`), `title`, `description`, `actionLabel?`, `onAction?` | Generic empty/no-results state. |
| `NavigationBar` | `tabs: NavTabItem<T>[]`, `active: T`, `onChange: (tab: T) => void` | Generic over the caller's own tab-key union `T extends string` (typically a route-name type). `NavTabItem<T> = { key: T, label: string, icon: LucideIcon }`. No built-in tab set — count, labels and icons are entirely caller-defined; pass 2 or more. |
| `SkeletonRow` | *(none)* | Shimmer placeholder for a loading chat-list row or bubble. |
| `Toast` | `variant: 'success'\|'warning'\|'error'`, `title`, `description?`, `icon?`, `persist?`, `onDismiss?` | Auto-dismisses after 4s unless `persist` is set — pass `persist` for connectivity/error states that need explicit resolution. |

## `MessageBubble` — the message-bubble component

`MessageBubble` is the single component for every message in a thread — one component parametrized
by `direction`/`context`/`content.kind`, not a family of per-type bubble components. Don't build a
new bubble component for a new content type; add a `MessageContent` variant instead (upstream
change, in this package, not in the consumer).

```tsx
<MessageBubble
  direction="outgoing"           // 'incoming' | 'outgoing' — required
  context="direct"               // 'direct' | 'group' — default 'direct'
  senderName="Maya Chen"         // shown as sender header, incoming + group only
  content={{ kind: 'text', text: 'On my way' }}
  replyTo={{ senderName: 'Dev Rao', content: { kind: 'text', snippet: 'New palette is in the shared folder' } }}
  timestamp="21:04"
  status="seen"                  // outgoing only: 'pending' | 'sent' | 'delivered' | 'seen'
  onPress={...}
  onLongPress={...}
  onSwipeReply={...}             // enables swipe-to-reply — see below
/>
```

`content: MessageContent` is a discriminated union on `kind`:
- `{ kind: 'text', text }` — normally renders with the timestamp (and, outgoing, delivery
  ticks) on its own row underneath, same as every other kind below. A message short enough
  to confidently stay on one line (currently ≤16 chars, no line breaks —
  `COMPACT_TEXT_MAX_LENGTH`/`isCompactText` in `MessageContent.tsx`) automatically renders
  through a second, compact variant instead, with the timestamp trailing inline at the end
  of that line (e.g. "Hi  09:01"). Chosen from the text alone, not a prop — ordinary
  messages are unaffected.
  Very long text (over `collapsedLength` × 1.25 characters, or more than `collapsedLines`
  lines; defaults 600 / 12, exported as `LONG_TEXT_COLLAPSED_LENGTH` /
  `LONG_TEXT_COLLAPSED_LINES`) renders collapsed: a preview cut on a word boundary and ending in
  "…", plus a "Show more" link (`<testID>.text.more`) that expands the bubble to the full text.
  Expanding is one-way. Optional fields: `collapsedLength?`, `collapsedLines?` (pass `Infinity`
  to never collapse), `defaultExpanded?` and `onExpand?`. The bubble holds its own expanded state,
  so in a virtualised list remember expanded ids from `onExpand` and pass `defaultExpanded` back,
  or a row re-collapses after it scrolls off-screen and remounts. These fields are the
  exported `CollapsibleTextOptions` type, which media captions share (below).
  Tappable links and phone numbers: the package doesn't detect them; pass what your app found as
  `links?: TextLink[]` (`TextLink = { start, end, kind: 'url' | 'phone', value }`, UTF-16 offsets
  into the text, `end` exclusive, sorted and non-overlapping), plus `onPressLink?(link)` and
  `onLongPressLink?(link)`. Each span is underlined in the bubble's link colour, has the
  accessibility role "link" and the ID `<text testID>.link.<i>` (`.text.link.<i>`, or
  `.caption.link.<i>` on a caption; `i` is its index in `links`). Pressing a span doesn't fire the
  bubble's `onPress`/`onLongPress`; swipe-to-reply still works. While collapsed, spans past the
  preview are dropped and one crossing the cut is shortened. No `links` renders plain text.
- `{ kind: 'markdown', text, onLinkPress?, onCopyCode?, selectable? }` — rich text through
  `MarkdownMessage` (see the molecules table), e.g. an AI answer. Never collapses. With a code
  block, table, maths, chart, stats or callout the bubble takes a definite
  `MARKDOWN_BUBBLE_WIDTH_FRACTION` (0.88) of the window so those can scroll sideways; otherwise it
  shrink-wraps like `text`. The body's ID is `.markdown`.
- `{ kind: 'aiDocument', text?, document, onLinkPress? }` — a Jewel AI document: the optional
  lead-in through `MarkdownMessage`, then a `DocumentCard` (`document` is its props without
  `tone`/`testID`; the tone follows the bubble). Takes `MARKDOWN_BUBBLE_WIDTH_FRACTION` of the
  window. The card's ID is `.aiDocument`. Not the same as `document`, which is a shared file.
  Quote it with `{ kind: 'aiDocument', title }`.
- `{ kind: 'image', source, aspectRatio?, onPress? }` — `aspectRatio` is the photo's own
  width ÷ height (default 4:3). Single media (`image`, `textImage`, `gif`, `video`'s thumbnail) is
  drawn full width in a box clamped between `MEDIA_MIN_ASPECT` (4/5, tallest) and
  `MEDIA_MAX_ASPECT` (16/9, widest), both exported along with `clampMediaAspect(ratio)`. Media
  outside that range fills the box and is cropped, centred: a 9:16 photo loses its top and bottom,
  a 3:1 panorama its sides. Pass the real ratio; show the full photo in your own viewer. Albums
  (`imageGroup`, fixed tiles), reply-quote thumbnails (fixed squares) and stickers aren't clamped.
- `{ kind: 'imageGroup', sources?: ImageSourcePropType[], tiles?: MediaTile[], caption?, onPressItem?(index) }`
  — 2×2 grid, `+N` overflow badge past 4. Pass `sources` for photos only, or `tiles` for an album
  of photos and videos (`tiles` wins when both are given; give one of them).
  `MediaTile = { source, kind?: 'image' | 'video', duration? }` (exported). A video tile draws a
  small centred play glyph and its `duration` as a bottom-right badge, except on the last visible
  tile when the `+N` scrim covers it; its accessibility label is "Video i of n" (photos: "Photo i
  of n"). `caption` sits under the grid like `textImage`'s (`.caption`, collapses like it).
- `{ kind: 'textImage', source, caption, aspectRatio?, onPress? }` — a long caption collapses
  exactly like long `text` (same thresholds, preview and link style), with a "Show more" link
  `<testID>.caption.more`; the caption itself stays `.caption`. `imageGroup` and `video` take the
  same optional `collapsedLength?`, `collapsedLines?`, `defaultExpanded?`, `onExpand?`, `links?`,
  `onPressLink?`, `onLongPressLink?` fields (`CollapsibleTextOptions`), applied to their caption. The link only expands: it sits outside the
  media's tap target and is its own pressable, so it never fires `onPress`/`onPlay`/`onPressItem`
  or the bubble's `onPress`/`onLongPress`.
- `{ kind: 'sticker', source, size?, caption? }` — no bubble fill; art, an optional caption
  line, then timestamp.
- `{ kind: 'gif', source, aspectRatio?, onPress? }` — renders a `GIF` badge.
- `{ kind: 'video', thumbnail, duration, aspectRatio?, caption?, onPlay? }` — `caption` sits under
  the video like `textImage`'s (`.caption`, collapses like it).
- `{ kind: 'voice', duration, waveform?: number[], progress?: number, playing?, onTogglePlay? }`
- `{ kind: 'document', fileName, fileSize, fileType, status?: AttachmentStatus, onPress? }`
- `{ kind: 'location', label, address?, mapImage?: ImageSourcePropType, status?: AttachmentStatus, onPress? }`
  — omit `mapImage` to show a generic placeholder tile (e.g. still generating a real preview).
- `{ kind: 'contact', name, subtitle?, avatar?: ImageSourcePropType, initials?, status?: AttachmentStatus, onPress? }`
  — avatar falls back to `initials`, then to a generic person glyph.
- `{ kind: 'link', url, title?, description?, image?: ImageSourcePropType, siteName?, status?: AttachmentStatus, onPress? }`
  — an unfurled link preview card. The package does no unfurling itself; fetch title/description/
  image yourself (or supply mock data) and pass the result in.

`document`/`location`/`contact`/`link` are the four "attachment-style" content kinds: content that
typically must be fetched before it's usable. All four share one `status?: AttachmentStatus` field
(`'downloading' | 'failed'`, omit for the normal ready/loaded look) — `'downloading'` shows a
spinner in place of the file glyph/map/avatar/preview image, `'failed'` shows a failure glyph and,
if you also pass `onPress`, makes the whole bubble tappable to retry. There's no `'downloaded'`
state to set — that's just the default look with `status` omitted.

`replyTo: QuotedMessage = { senderName, content: QuotedContent, onPress? }` renders a nested quote
block inside the bubble. `QuotedContent` is a **separate**, narrower union (thumbnails/snippets,
not full content — e.g. `{ kind: 'image', thumbnail }` not `source`): `text`, `image`, `video`,
`sticker`, `gif`, `imageGroup`, `voice`, `document` (`{ fileName }`), `location` (`{ label }`),
`contact` (`{ name }`), `link` (`{ title?, url }`). `imageGroup` is
`{ thumbnails, count?, videoCount? }`: the label reads "N photos" with no videos, "N videos" when
all `count` are videos, otherwise "N items"; the mini grid shows the first four thumbnails.
The quote's sender/snippet column is never narrower than `QUOTE_TEXT_MIN_WIDTH` (120pt), so a
short reply ("hello") to a video or photo widens the bubble enough to show the name and a label
like "Video · 0:05" next to the 40pt thumbnail. Long replies still wrap at the usual ~75% cap.

Reactions (e.g. `ReactionPill` rows) are **not** part of `MessageBubble` — render them separately,
positioned under the bubble, keyed off your own message data.

`onSwipeReply?: () => void` enables WhatsApp/iMessage-style swipe-to-reply: dragging the bubble
toward the thread's center (right for incoming, left for outgoing) reveals a reply icon and, past a
threshold, fires this callback once — the bubble always springs back to place afterward, it never
stays displaced. Typical wiring: the callback sets your own "replying to" state, which you then pass
into `ChatInputBar`'s `replyTo`/`onCancelReply` (see the component index above) and clear on send.
`describeQuotedContent(content: QuotedContent)` (exported alongside `MessageBubble`) returns the
same `{ label, Glyph? }` pair the in-bubble quote uses, for building a matching reply-bar preview or
snippet text yourself.

## `ChatInputBar`'s Sticker/GIF tabs — bring your own data source

The package has **no idea Klipy (or any GIF/sticker provider) exists** — `stickers`/`gifs` are typed
generically so any backend can feed them:
```ts
interface PickerMediaItem { id: string | number; previewUri: string; fullUri: string }
interface MediaSearchState {
  items: PickerMediaItem[];
  loading: boolean;
  error?: string;
  query: string;                          // round-tripped so switching tabs doesn't lose it
  onSearch: (query: string) => void;      // '' means "show trending" — debounce before fetching
}
```
Omit `stickers`/`gifs` entirely and those tabs just show "unavailable" — the Emoji tab (bundled,
no network) always works regardless. The reference implementation (Klipy-backed) lives in the
*consuming app*, not here: `src/api/klipy.ts` (fetch + response mapping) and
`src/hooks/useMediaPicker.ts` (the `MediaSearchState` producer, one hook per tab) in this repo's own
`ConversationScreen.tsx` usage, if you want a working example to copy for a different provider.

## `ChatInputBar`'s mic button — mock recorder, real integration seams

Tapping the mic (visible whenever the text field is empty) replaces the composer row with a
record → stop → review → send flow: **recording** (pulsing dot, live timer, live fake waveform,
trash to cancel, a checkmark button to stop), then **reviewing** (play/pause over a frozen
waveform, timer showing final length, trash to discard, send arrow to commit). Like the
Sticker/GIF tabs, **the package has no concept of a real audio file or microphone** — the timer and
waveform are a self-contained mock (`setInterval`, `Math.random()` bar heights) purely so the UI
has something to show. `onSendVoiceNote({ duration, waveform })` fires on commit with that mock
data — `duration` is a real elapsed-time string (`"0:06"`), not a placeholder.

To back it with real audio (e.g. `expo-audio`), the seams are `onRecordingStart` (fires when the
mic is tapped — start real mic capture here), `onRecordingStop` (fires on the stop button, i.e.
recording → reviewing — stop capture and hold onto the resulting file here, in your own state),
`onDiscardRecording` (fires on the trash button, from either step — discard whatever file you were
holding onto), and `onSendVoiceNote` (fires on commit — attach whatever real audio you captured to
the message you construct; the mock `duration`/`waveform` are still useful for the message's
*display*, they just won't line up with the real file unless you also track your own elapsed time).
`onDiscardRecording` does **not** fire after a successful send — only on an explicit discard.

The review step's play/pause button is a separate seam: by default it's `ChatInputBar`'s own mock
toggle (flips the icon, no real audio — fine when nothing real was captured either). Pass **both**
`previewPlaying` and `onTogglePreviewPlayback` to take it over completely — e.g. wire them to real
playback of the file you got from `onRecordingStop`, so reviewing before sending actually plays back
what was recorded. Provide both together; the internal mock toggle is fully bypassed once either is
set, so a consumer can't accidentally end up with the icon controlled but the audio not (or vice
versa).

## Testing / `testID` (Maestro, Detox, RNTL)

Every exported component accepts an optional `testID?: string`, set on its root native element.
Composite components also give their own children IDs, built from that root ID with dot-separated
suffixes. Child IDs only exist when you pass a root `testID`; the package never sets IDs on its
own. Use `subTestID(base, ...parts)` (returns `undefined` when `base` is) to build IDs the same way,
and `testIDSegment(text)` to turn a route name or label into one kebab-case segment
(`'SelectContacts'` → `'select-contacts'`).

| Component | Root | Derived child IDs |
|---|---|---|
| `Header` | `testID` | `.back`, `.identity`, `.title`, `.subtitle`, `.action.<key>`, `.gamebar` |
| `NavigationBar` | `testID` | `.tab.<key>` (also `accessibilityState.selected`) |
| `ChatInputBar` | `testID` | `.input`, `.send` / `.mic` (same button: `.send` when there's text, `.mic` when empty; always `.send` with `showVoiceNote={false}`), `.emoji`, `.attach` (absent with `showAttach={false}`), `.reply`, `.cancel-reply`; panel: `.panel`, `.panel.tab.<emoji\|sticker\|gif>`, `.panel.search`, `.panel.grid`, `.panel.item.<index>`; recorder: `.recorder`, `.recorder.discard`, `.recorder.preview-play`, `.recorder.stop`, `.recorder.send` |
| `MarkdownMessage` | `testID` | `.code.<i>`, `.table.<i>`, `.table.<i>.chart`, `.math.<i>`, `.stats.<i>`, `.chart.<i>`, `.callout.<i>` (counted per kind, in reading order) |
| `CodeBlock` | `testID` | `.copy`, `.code` |
| `DataTable` | `testID` | `.row.<i>` |
| `StatGrid` / `SimpleBarChart` / `Callout` | `testID` | `.tile.<i>` / `.bar.<i>` / `.title` |
| `DocumentCard` | `testID` | `.preview` (tappable title area), `.title`, `.summary`, `.meta`, `.status` (badge), `.progress`, `.open`, `.send`, `.download`, `.copy`, `.retry` |
| `MessageBubble` | the bubble itself | `.text`, `.text.more`, `.markdown`, `.sender`, `.quote`, `.meta`, `.timestamp`, `.status`, `.media`, `.tile.<i>` (imageGroup), `.tile.<i>.video` (imageGroup video tile), `.voice`, `.voice.play`, `.document`, `.aiDocument`, `.contact`, `.sticker`, `.caption` (textImage, imageGroup, video), `.caption.more` (its "Show more" link, long captions only), `.text.link.<i>` / `.caption.link.<i>` (spans from `links`), `.retry` |
| `AttachmentSheet` | the sheet | `.backdrop`, `.option.<photos\|camera\|file\|audio>` |
| `ButtonPrimary` / `ButtonGhost` | `testID` | `.icon` (only when `icon` is set) |
| `EmptyState` | `testID` | `.title`, `.action` |
| `Toast` | `testID` | `.dismiss` |
| `VoiceNote` | `testID` | `.play` |
| `InputField` | the `TextInput` (so `inputText` works on it) | `.container` |
| everything else | `testID` | — |

Keyed collections use the key you already supply (`HeaderAction.key`, `NavTabItem.key`), so IDs
don't change when items are reordered. Pass a record id when you render lists (for example
`testID={`chat.message.${msg.id}`}`).

iOS caveat: a pressable bubble (`onPress`/`onLongPress` set) is one accessibility element, so
XCUITest-based tools may not see IDs inside it (`.voice.play`, `.tile.<i>`). Check with
`maestro hierarchy`. If an inner ID is missing, target the bubble's own ID.

## Common gotchas

- Forgetting `GestureHandlerRootView`/`ThemeProvider`/`SafeAreaProvider`/`useAppFonts()` at the
  root — every hook in this package (`useTheme`, `useThemeColors`, `useStyles`, anything using
  `useSafeAreaInsets`) throws or silently misbehaves without the latter three; `onSwipeReply` and
  any other gesture does nothing at all (no error) without `GestureHandlerRootView`.
- Reaching for `MediaBubble`/`VoiceNote`/`ReplyPreview` inside a message thread — use
  `MessageBubble`'s `content.kind` / `replyTo` instead; those three are for standalone use outside
  a thread (e.g. `ReplyPreview` above an unsent composer).
- Wrapping a text bubble in a shrink-wrapped parent. A `text` (or plain `markdown`) bubble caps
  itself at 75% of its row with flexbox, which needs the bubble's parent to have a definite width
  (`alignSelf: 'stretch'` in a column, `flex: 1` in a row). A plain `<View>` between an
  `alignItems: 'flex-end'` column and the bubble breaks that, and wrapping text then runs the
  parent's full width. The bubble now also stops at `TEXT_BUBBLE_MAX_WIDTH_FRACTION` (0.75) of the
  window as a backstop, but give the parent a definite width so the cap is 75% of the row as
  designed.
- Hardcoding hex colors or raw `px` spacing instead of theme tokens — breaks the light/dark swap.
- Passing both `icon` and `image` on a `HeaderAction` — they're mutually exclusive (vector vs
  raster); only one renders.
