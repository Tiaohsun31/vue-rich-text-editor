# Changelog

All notable changes to this package are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
(pre-`1.0.0`: minor versions may include behavior changes).

## [0.7.0] - 2026-12-12

### Added

- **Clear formatting** — a default toolbar button and `Ctrl/Cmd+\` shortcut (as in Google
  Docs), backed by a new `clearFormatting()` command registered by
  `createDefaultExtensions`. It removes inline styles (bold, italic, underline, strike,
  code, color, font, size, highlight) and text alignment, and keeps links and block types
  (headings, lists, quotes), matching CKEditor 5's Remove Format. With no selection, text
  typed afterwards is unformatted. New icon `ClearFormattingIcon` and message key
  `clearFormatting` (all three locales).
- **Collapsible block toolbar button.** `Details` was in the default set with no way to
  insert it from the UI. The new button wraps the selected blocks into a collapsible
  block, opens it so the wrapped text stays visible, and moves the cursor to its title;
  inside one, it unwraps it. New icon `DetailsIcon` and message key `insertDetails`.
- **`Ctrl/Cmd+K` link shortcut** (as in CKEditor, TinyMCE and Google Docs; Tiptap's Link
  has none). It opens the editor's link dialog, or the edit dialog with the URL filled in
  when the cursor is on a link. Registered by `RichTextEditor` (it needs the dialog), so it
  is kept with `resolveExtensions` too; it does nothing when read-only.
- **Decrease / increase indent buttons** for lists, after the list buttons, as in the
  default toolbars of CKEditor, TinyMCE and Google Docs. Before, nesting was only
  reachable with `Tab` / `Shift+Tab`. They use Tiptap's `liftListItem` / `sinkListItem`,
  act on list items only (Tiptap has no paragraph indent), and are disabled where they
  can't apply, such as on the first item. Decreasing a top-level item moves it out of the
  list. New icons `OutdentIcon` / `IndentIcon` and message keys `outdent` / `indent`.
- **Code buttons.** StarterKit's inline code and code block had no UI, only Markdown
  shortcuts (backticks, ```` ``` ````) and `Mod-E` / `Mod-Alt-C`. A code block button now
  follows blockquote in the toolbar, and an inline code button follows strikethrough in
  the text bubble menu (inline code applies to a selection, and the toolbar is already
  long). New icons `InlineCodeIcon` / `CodeBlockIcon` and message keys `inlineCode` /
  `codeBlock`.
- **Highlight color palette.** The highlight button opens a palette of six light colors
  (yellow, the old default, first) and *Remove highlight*, as in CKEditor's highlight
  dropdown. Before, it could only toggle yellow, though `Highlight` was already
  `multicolor`. Backed by a new toolbar item type, `ToolbarColorPicker`
  (`{ type: 'colorPicker', colors, clearLabel, getValue, command }`), exported with
  `ToolbarColorOption`. New message keys `removeHighlight` and `colorYellow` /
  `colorGreen` / `colorBlue` / `colorPink` / `colorPurple` / `colorOrange`.
- `createDefaultExtensions` takes a `messages` option (defaults to `zh-TW`) for text on
  nodes; `RichTextEditor` passes the current locale.

### Fixed

- **Toolbar and bubble menu buttons work from the keyboard.** Their actions ran on
  `mousedown`, so tabbing to a button and pressing Enter or Space (which only sends
  `click`) did nothing. Actions now run on `click`; `mousedown` is still prevented so the
  editor keeps its selection. This covers the toolbar, every bubble menu (including the
  optional lightbox one) and the grid / flex-columns controls.
- The collapsible block's expand/collapse button had a hard-coded Chinese `aria-label`
  in every locale. It now uses the new `detailsExpand` / `detailsCollapse` messages.
- The image lightbox badge's tooltip was hard-coded Chinese; it now uses
  `toggleImageLightbox`.
- **URLs typed without a protocol became relative links.** Entering `example.com` in the
  link dialog stored `href="example.com"`, which breaks on the published page: Link's
  `defaultProtocol` only applies to autolink and paste. The dialog now adds it
  (`https://example.com`) and turns e-mail addresses into `mailto:`, following CKEditor's
  `link.defaultProtocol`. URLs that already have a scheme and site paths starting with
  `/`, `#`, `?` or `.` are left as typed. With no text selected, the inserted link text
  is what was typed.

### Changed

- **The font menu lists generic Western fonts only** (Arial, Courier New, Georgia, Tahoma,
  Times New Roman, Trebuchet MS, Verdana), as in CKEditor. *Sans Serif* (which was
  `"Noto Sans TC"`) and *微軟正黑體* were removed: they assumed a Chinese locale. Saved
  documents keep their fonts (they are inline styles), and the four fonts that stayed keep
  their values. To offer CJK fonts, add them to the `fontFamily` item's options (see the
  README's Toolbar section).
- The default `highlight` toolbar item is now a `colorPicker` instead of a button. Code that
  looks it up by name still finds it.
- **Code blocks follow the theme.** They were always dark (`#1f2937`), which stood out on
  light pages. In the light theme they now use a light gray background with the normal
  text color, as in CKEditor 5 and Google Docs; the dark theme looks the same as before.
  To keep them dark, override `.rte-content .ProseMirror pre` in the host's CSS.
- **Adding a link with no text selected** now inserts the URL as the link text, as in
  CKEditor and Google Docs. Before, the link only applied to text typed next, so nothing
  visible happened.
- **Links survive `unsetAllMarks()`.** The default Link is now `Link.extend({ clearable:
  false })`, added directly instead of through `StarterKit` (which now gets `link: false`),
  with the same options as before. Code that calls `unsetAllMarks()` to strip links should
  pass `{ ignoreClearable: true }` or use `unsetLink()`. `@tiptap/extension-link` is now a
  direct dependency.

## [0.6.0] - 2026-12-03

### Added

- **Markdown import / export** (optional subpath
  `@tiaohsun/vue-rich-text-editor/extensions/markdown`, off by default), built on the
  official `@tiptap/markdown`. Positioned as an **interchange format, not a storage
  format or editing mode**: Markdown can't express colors, font sizes or alignment, so it
  is kept out of `v-model` / autosave paths where formatting would be lost silently.
  - `MarkdownExtension` — the official API (`editor.getMarkdown()`, `editor.markdown`,
    `contentType: 'markdown'`), plus rules so that **export never deletes content**:
    whatever Markdown can't express (text styles, colored highlights, alignment, sized
    images, complex tables, and custom nodes/marks without Markdown rules) is written as
    inline HTML and restored on import. Without these rules the official extension
    silently drops `grid` / `flex-columns` blocks along with their content, and loses
    image/video sizing and alignment.
  - Inline HTML is generated straight from each node's `renderHTML`, without the DOM:
    browsers normalize styles set through the CSSOM (ProseMirror's `getHTML()` turns
    `#dc2626` into `rgb(220, 38, 38)`), so colors now round-trip unchanged, and export
    works without a DOM.
  - Each editor uses its own `marked` instance instead of the shared global one, so
    creating editors repeatedly no longer piles up tokenizers.
  - Toolbar items `createExportMarkdownToolbarItem(t)` (copy to clipboard) and
    `createImportMarkdownToolbarItem(t)` (paste or pick a `.md` file; inserted at the
    cursor, undoable).
  - `ResizableYoutube`, `grid` and `flex-columns` now carry Tiptap Markdown rules
    (Pandoc-style `:::` blocks). They are inert unless the Markdown extension is added.
- **Multi-line dialog** — `RteDialogService.promptText` / `promptTextWithFallback`: a
  textarea prompt with an optional "choose file" button. `ToolbarContext` gains an
  optional `promptText`.
- **`RichTextEditor` exposes the `editor` instance** through a template ref, so hosts can
  call Tiptap APIs such as `editor.getMarkdown()`.
- **`#menus` slot** (slot props `{ editor }`) for bubble menus of optional extensions. It
  renders inside the editor's provide scope, so a menu like `LightboxBubbleMenu` now uses
  the editor's dialogs and locale instead of falling back to `window.prompt` and zh-TW.
  Like the built-in bubble menus, it isn't rendered when `readonly`.
- **Light / dark theme** — new `theme` prop: `'light'` (default), `'dark'`, or `'auto'`
  to follow the OS `prefers-color-scheme`. The default stays light so existing light-only
  sites don't get a dark editor for visitors in OS dark mode (CKEditor 5 and TinyMCE
  default to light too). Only the editing interface changes; stored content and exported
  HTML don't. Highlighted text uses dark lettering in dark mode to stay readable.
- **Every color is now a `--rte-*` CSS variable** on `.rte-editor`, so hosts can retheme
  without the prop. Light values are the previous colors.

### Changed

- **Raised the Tiptap peer dependency floor** for `@tiptap/core`, `@tiptap/pm`
  and `@tiptap/vue-3` from `^3.0.0` to `^3.27.3`, matching the bundled Tiptap
  extensions. Every Tiptap package requires its `@tiptap/*` peers at the exact
  same version, so the old `^3.0.0` floor let hosts on an older core install
  cleanly and then hit peer warnings or duplicate ProseMirror/Tiptap instances.
  Hosts below 3.27.3 now get an explicit peer warning at install time; upgrade
  all `@tiptap/*` packages together.
- The grid and flex-columns control bars used a slightly bluer gray (Tailwind "slate")
  than the rest of the editor. They now share the editor's color tokens, so their grays
  shift a little.
- The editor sets `color-scheme` on its root, so native controls inside it (selects, the
  color picker, scrollbars) match the editor's theme rather than the page's.

### Fixed

- **Text lightbox survived only one save as HTML.** On HTML import, `<a href="#" data-lightbox>`
  was claimed by Link's higher-priority `a[href]` rule and became a plain link, so
  content stored with the default `outputFormat: 'html'` lost its lightbox marks on
  reload. The lightbox parse rule now takes precedence.
- **"Export HTML" did nothing without the Clipboard API** (plain `http://` pages, some
  embedded WebViews). It now opens a multi-line dialog with the HTML for manual copying,
  the same as "Export Markdown"; the manual-copy fallback after a failed clipboard write
  also switched from a single-line input to that multi-line dialog.
- **Text color picker opened at black for content stored as HTML.** Browsers serialize
  `#dc2626` as `rgb(220, 38, 38)` in `getHTML()`, so after a reload the color attribute is
  `rgb()`, which browsers without CSS-color support in `<input type="color">` reset to
  black. The picker now opens at the current color: `#rgb`, `#rrggbbaa`, `rgb()` and
  `rgba()` are converted to `#rrggbb` for the picker only; the document is unchanged.
- **`promptLinkWithFallback` wasn't actually exported**, although 0.3.0 listed it as
  exported. It is now available from the package entry, together with the
  `LinkPromptFn`, `RteLinkPromptOptions` and `RteLinkPromptResult` types (`LinkPromptFn`
  is used by `ToolbarContext.promptLink`). Hosts can build their own link button with
  the same "Open in new tab" dialog as the built-in one.

## [0.5.0] - 2026-08-03

### Added

- **Sticky toolbar.** The toolbar now pins to the top of whatever scrolls — the
  page, or the nearest scrollable ancestor such as a modal body — so it stays
  reachable while editing long documents. New `stickyToolbar` prop (default
  `true`); pass `false` to opt out. The offset for pages with a fixed header is
  the CSS variable `--rte-toolbar-offset` (default `0`), mirroring CKEditor 5's
  `ui.viewportOffset.top` and TinyMCE's `toolbar_sticky_offset`. The pinned
  toolbar carries a soft drop shadow so it reads as a layer floating above the
  content that scrolls beneath it.
  A sticky element's `top` resolves against the scroll container's *content* box,
  so a scroll container with `padding-top` (a modal body with `p-4`, for example)
  would pin the toolbar that far below the visible top and let content show
  through the strip above it. The toolbar masks that strip itself, so hosts do
  not have to restructure their padding.

- **Two optional layout extensions**, available via subpath imports and off by
  default (multi-column layout is not a core feature of CKEditor 5 or TinyMCE
  either, so it is opt-in):
  - `@tiaohsun/vue-rich-text-editor/extensions/grid` — a responsive grid
    block with configurable desktop (1–6) and mobile (1–3) column counts, plus
    `GridExtension`, `createGridToolbarItem(t)`, and the `insertGrid()` command.
  - `@tiaohsun/vue-rich-text-editor/extensions/flex-columns` — a two-column layout
    where either side can take the remaining width and which stacks on narrow
    containers, plus `FlexColumnsExtension`, `createFlexColumnsToolbarItem(t)`,
    and the `insertFlexColumns()` command.

  Every node these register is `rte`-prefixed (`rteGrid`/`rteGridCell`,
  `rteFlexColumns`/`rteFlexColumn`), and the cell classes in exported HTML are
  likewise `rte-grid-cell` / `rte-flex-column`. Tiptap only `console.warn`s on
  duplicate extension names before silently letting the later one win, so generic
  names would be a hard-to-diagnose collision with a host's own nodes.

  Both export self-contained HTML — the container and item styles are inline, so
  rendered content needs no stylesheet. Their editing chrome uses the package's
  own inline SVG icons and the built-in i18n, and their styles ship in
  `editor.css` like every other part of the package.
- Icons: `ArrowLeftIcon`, `ArrowRightIcon`, `PlusIcon`, `MinusIcon`, `ColumnsIcon`.
- i18n keys for the two layout extensions (`gridLabel`, `gridDesktop`,
  `gridMobile`, `gridDecreaseColumns`, `gridIncreaseColumns`, `gridAddCell`,
  `gridAddCellShort`, `gridDelete`, `gridDeleteShort`, `flexLabel`, `flexHint`, `flexGrowLeft`,
  `flexGrowRight`, `flexGrowSideGroup`, `flexDelete`, `flexDeleteShort`) in all
  three locales.

### Changed

- **BREAKING (behavior):** The toolbar is sticky by default. Set
  `:sticky-toolbar="false"` to restore the previous behavior.
- `.rte-editor` now uses `overflow: clip` instead of `overflow: hidden`
  (`hidden` is kept on the preceding line as a fallback for Safari < 16). Both
  clip the rounded corners identically, but `hidden` makes the element a scroll
  container, which would confine the sticky toolbar to the editor itself instead
  of the page. Sticky positioning therefore does not take effect on Safari < 16;
  layout is unaffected there.
- Bubble menu floating containers carry a `.rte-bubble-root` class with
  `z-index: 25`, so they render above the sticky toolbar (`z-index: 20`).
- `insertGrid()` and `insertFlexColumns()` seed their cells with empty
  paragraphs rather than placeholder text, so the nodes carry no language
  assumption. While editing, cells get a minimum size so an empty one stays
  visible and clickable — the non-growing side of a flex layout is sized to
  `max-content` and would otherwise collapse to a hairline. Read-only rendering
  is unchanged.

## [0.4.0] - 2026-08-03

### Added

- **YouTube video bubble menu.** Selecting an embedded video now shows a bubble
  menu with align left / center / right, edit URL, and delete. Alignment is
  written to the wrapper `<div data-youtube-video>` as `data-align` plus inline
  `margin` styles, so exported HTML aligns without the editor stylesheet.
- **Resizable / alignable video node** (`ResizableYoutube`), replacing the plain
  official `Youtube` extension in `createDefaultExtensions`. Adds an `align`
  attribute and a `size` attribute (percentage width) on top of the official
  node, plus a Vue NodeView with a drag-to-resize handle.
- i18n keys: `promptEditYoutubeUrl`, `invalidYoutubeUrl`, `editYoutubeUrl`,
  `deleteYoutube` (all three locales).

### Changed

- `createDefaultExtensions` now includes `ResizableYoutube` instead of the plain
  official `Youtube`. The node name is unchanged (`youtube`), so stored documents
  and `setYoutubeVideo()` keep working; existing videos load as left-aligned at
  the configured default width. Exported HTML for a video now carries inline
  `width`/`margin` styles on the wrapper `<div>` and a `data-align` attribute.

### Fixed

- **Clicking an embedded video in the editor played it instead of selecting it.**
  The cross-origin `<iframe>` swallowed `mousedown`, so ProseMirror never created
  a `NodeSelection` and no bubble menu could ever trigger. While editing, the
  iframe no longer receives pointer events; in read-only mode it stays fully
  interactive and playable.
- The text bubble menu no longer shows on top of the video bubble menu (a
  `NodeSelection` is not an empty selection).
- **Image and video node views ignored `readonly` changes made after mount.**
  `editor.isEditable` is a plain getter, not a reactive source, so a `computed`
  wrapping it kept the value captured at node view creation. Toggling `readonly`
  at runtime left the resize handle active on a read-only editor (dragging it
  actually mutated the document and emitted `update:modelValue`), or hid it
  permanently after switching back to editable. Both node views now track
  editability from the editor's `update` event. Editors whose `readonly` never
  changes after mount were unaffected.

## [0.3.0] - 2026-07-24

### Added

- **Link "Open in new tab" toggle.** The link dialog now shows an "Open in new
  tab" checkbox. When enabled, the link is written with `target="_blank"` and
  `rel="noopener noreferrer"`. Available consistently from all three entry
  points: the toolbar link button, the text selection bubble menu, and the link
  bubble menu (which pre-fills the checkbox from the link's current `target`).
- `promptLink` on the dialog service and the `promptLinkWithFallback` helper
  (exported), plus `promptLink` on `ToolbarContext`, for prompts that combine a
  text input with a checkbox.

### Changed

- **BREAKING (behavior):** Links now default to **opening in the same tab**.
  Previously every link inherited Tiptap's default `target="_blank"`. Opening in
  a new tab is now opt-in per link via the new checkbox.
- **BREAKING (behavior):** The default `rel` no longer includes `nofollow`.
  Links get no `rel` by default; only links opened in a new tab receive
  `rel="noopener noreferrer"` (for security), matching the defaults of editors
  like CKEditor and TinyMCE.
- URLs typed without a scheme now default to `https` (`defaultProtocol: 'https'`).
  Values that already carry a scheme (e.g. `mailto:`, `tel:`) are unaffected.
