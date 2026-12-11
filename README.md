# @tiaohsun/vue-rich-text-editor

> **English** · [繁體中文](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/README.zh-TW.md)

A thin, batteries-included Vue 3 wrapper around [Tiptap](https://tiptap.dev) v3.

**Every feature in this package comes from Tiptap.** We only bundle the official
extensions into a ready-to-use editor component with a toolbar and bubble menus,
so you can drop in a rich text editor without wiring everything up yourself.

> There is intentionally **no separate technical documentation**. For anything
> beyond what is shown here — adding nodes/marks, custom commands, keyboard
> shortcuts, node views, schema, etc. — use Tiptap directly and read the
> [official Tiptap docs](https://tiptap.dev/docs). This package does not invent
> its own plugin system; you extend it the exact same way you extend any Tiptap editor.

---

## Features

All provided by Tiptap, pre-wired here:

- Headings, bold/italic/underline/strike, blockquote, lists (indent / outdent buttons, or `Tab` / `Shift+Tab`), inline code (text bubble menu) & code block (toolbar), horizontal rule
- Links (with a link bubble menu); `Ctrl/Cmd+K` adds a link, or edits the one at the cursor
- Tables (insert/merge/split via a table bubble menu)
- Images — resizable & alignable node view, with an image bubble menu
- YouTube embeds — resizable & alignable node view, with a video bubble menu
- Text alignment, text color, font family, font size, highlight (color palette)
- Clear formatting (`Ctrl/Cmd+\`) — removes inline styles and alignment, keeps links and
  block types (headings, lists, quotes), like CKEditor 5's Remove Format
- Collapsible blocks via the official `Details` extension (native `<details>`), with a toolbar button
- Placeholder, and `Ctrl/Cmd+Shift+Enter` to exit a blockquote/table
- A configurable toolbar and text/table/image/video/link bubble menus
- Output as **HTML** or **Tiptap JSON**

Optional (opt-in) extensions: image upload handler, text lightbox, image lightbox,
layout blocks, and Markdown import/export.

---

## Install

```bash
npm i @tiaohsun/vue-rich-text-editor
# or: pnpm add @tiaohsun/vue-rich-text-editor
```

Peer dependencies you must also install (kept as a single shared copy to avoid
duplicate ProseMirror/Tiptap instances):

```bash
npm i vue@^3.5 @tiptap/core@^3.27.3 @tiptap/pm@^3.27.3 @tiptap/vue-3@^3.27.3
```

Tiptap packages require every `@tiptap/*` package to be on the **same version**.
When upgrading, upgrade them together (e.g. `pnpm up "@tiptap/*"`).

---

## Quick start

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RichTextEditor } from '@tiaohsun/vue-rich-text-editor'
import '@tiaohsun/vue-rich-text-editor/styles'

const content = ref('') // HTML string by default
</script>

<template>
  <RichTextEditor v-model="content" placeholder="Start typing…" />
</template>
```

Store as Tiptap JSON instead of HTML:

```vue
<RichTextEditor v-model="doc" output-format="json" />
```

Read-only rendering (e.g. to display saved content):

```vue
<RichTextEditor :model-value="content" readonly />
```

---

## `<RichTextEditor>` props

| Prop                | Type                                            | Default  | Description                                              |
| ------------------- | ----------------------------------------------- | -------- | ------------------------------------------------------- |
| `modelValue`        | `string \| JSONContent \| null`                 | `''`     | `v-model`. HTML string, or Tiptap JSON when `output-format="json"`. |
| `outputFormat`      | `'html' \| 'json'`                              | `'html'` | What `update:modelValue` emits.                         |
| `extensions`        | `Extensions`                                    | `[]`     | Extra Tiptap extensions appended to the defaults.       |
| `resolveExtensions` | `(ctx) => Extensions`                           | —        | Fully replace the default extension set.                |
| `toolbarItems`      | `ToolbarItem[]`                                 | defaults | Override the toolbar (see below).                       |
| `placeholder`       | `string`                                        | —        | Placeholder text.                                       |
| `readonly`          | `boolean`                                       | `false`  | Disable editing; hides the toolbar and bubble menus.    |
| `stickyToolbar`     | `boolean`                                       | `true`   | Pin the toolbar to the top of the scroll container (see below). |
| `theme`             | `'light' \| 'dark' \| 'auto'`                   | `'light'` | Interface theme; `auto` follows the OS setting (see below). |

### Accessing the editor

The Tiptap `editor` instance is exposed through a template ref (`undefined` until the
component is mounted), e.g. to call `editor.getJSON()` or `editor.getMarkdown()`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RichTextEditor } from '@tiaohsun/vue-rich-text-editor'

const rte = ref<InstanceType<typeof RichTextEditor> | null>(null)
const save = () => console.log(rte.value?.editor?.getJSON())
</script>

<template>
  <RichTextEditor ref="rte" v-model="content" />
</template>
```

Bubble menus from optional extensions go in the `#menus` slot (slot props: `{ editor }`).
It renders inside the editor, so the menu uses the editor's dialogs and locale; like the
built-in bubble menus, it isn't rendered when `readonly`. See **Text lightbox** below.

### Sticky toolbar

The toolbar stays pinned to the top of whatever scrolls — the page, or the nearest
scrollable ancestor (a modal body, a scrollable panel). This keeps it reachable in
long documents, matching CKEditor 5's classic editor and TinyMCE's `toolbar_sticky`.

If your page has a `position: fixed` / `sticky` header that would cover the toolbar,
set the offset via CSS — the same idea as CKEditor's `ui.viewportOffset.top` and
TinyMCE's `toolbar_sticky_offset`, and like both of those it defaults to `0`:

```css
.my-editor-wrapper {
	--rte-toolbar-offset: 64px;
}
```

Pass `:sticky-toolbar="false"` to opt out entirely.

> Requires that no ancestor between the scroll container and the editor uses
> `overflow: hidden` — that would trap the sticky element inside it. `overflow: clip`
> and `overflow: auto/scroll` are both fine.

### Light / dark theme

```vue
<RichTextEditor v-model="content" theme="auto" />
```

- `light` (default) — the light interface. The content area keeps your page's own
  background and text color, as in earlier versions.
- `dark` — dark toolbar, dialogs and controls, and a dark content area.
- `auto` — follows the OS `prefers-color-scheme`, switching live.

The default stays `light` so that a light-only site doesn't suddenly get a dark editor
for visitors whose OS is in dark mode (CKEditor 5 and TinyMCE also default to light).
If your app has its own theme switch, bind it: `:theme="isDark ? 'dark' : 'light'"`.

The theme only affects the editing interface — stored content and exported HTML are
unchanged. Highlighted text uses dark lettering in dark mode so it stays readable on
the light highlight colors.

Every color is a CSS variable on `.rte-editor`, so you can retheme without the prop:

```css
.my-editor-wrapper .rte-editor {
	--rte-accent: #7c3aed;
	--rte-link: #7c3aed;
}
```

Main tokens: `--rte-bg`, `--rte-bg-subtle` (toolbar, table headers), `--rte-bg-muted`,
`--rte-border`, `--rte-text`, `--rte-text-secondary`, `--rte-text-muted`,
`--rte-accent`, `--rte-link`, `--rte-highlight`, `--rte-danger`. The full list is at the
top of [`editor.css`](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/src/styles/editor.css).

---

## Extending (the Tiptap way)

`extensions` is just an array of native Tiptap extensions appended to the built-in set:

```vue
<script setup lang="ts">
import { RichTextEditor } from '@tiaohsun/vue-rich-text-editor'
import MyExtension from './MyExtension' // a normal Node/Mark/Extension.create(...)
</script>

<template>
  <RichTextEditor v-model="content" :extensions="[MyExtension]" />
</template>
```

Need full control over the default set? Use `resolveExtensions`:

```ts
import { createDefaultExtensions } from '@tiaohsun/vue-rich-text-editor'

const resolve = () => [
  ...createDefaultExtensions({ placeholder: '…' }),
  // add / remove / reorder as you like
]
```

`resolveExtensions` receives the default set already in the editor's locale. When you
call `createDefaultExtensions` yourself, pass `messages` (e.g. `en` from the package) for
labels that live on nodes, such as the collapsible block's expand button; it defaults to
`zh-TW`.

> Writing the extension itself (nodes, marks, commands, node views) is plain
> Tiptap — see the [Tiptap docs](https://tiptap.dev/docs/editor/extensions/custom-extensions).

---

## Optional extensions

Imported from subpaths so they stay out of the core bundle until you opt in.

### Image upload

```ts
import { ImageUploadExtension, imageUploadToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/image-upload'
import type { ImageUploadHandler } from '@tiaohsun/vue-rich-text-editor/extensions/image-upload'

const upload: ImageUploadHandler = async (file) => {
  const url = await uploadSomewhere(file) // your storage (R2, S3, …)
  return { url }
}
```

```vue
<RichTextEditor
  v-model="content"
  :extensions="[ImageUploadExtension.configure({ upload })]"
  :toolbar-items="[...defaultToolbarItems, imageUploadToolbarItem]"
/>
```

### Text lightbox

Wraps the selected text in `<a data-lightbox="true" data-lightbox-type="text" …>`.

```ts
import { LightboxBubbleMenu, LightboxExtension, lightboxToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/lightbox'
```

```vue
<RichTextEditor
  v-model="content"
  :extensions="[LightboxExtension.configure({})]"
  :toolbar-items="[...defaultToolbarItems, lightboxToolbarItem]">
  <template #menus="{ editor }">
    <LightboxBubbleMenu :editor="editor" />
  </template>
</RichTextEditor>
```

`LightboxBubbleMenu` appears when the cursor is inside a lightbox, showing its image URL
with edit and remove buttons. Mount it in the `#menus` slot so it uses the editor's dialogs
and locale.

### Image lightbox

Adds a `lightbox` attribute to images. When toggled on, the image renders with
`data-lightbox="true"` / `data-lightbox-src` / `data-lightbox-alt` for a front-end
lightbox library to pick up.

This extension only produces the markup contract — it does not display a lightbox
itself. **It is opt-in**: without it, the image bubble-menu lightbox toggle and the
in-editor 🔍 badge do not appear. Load it only when your front-end actually wires up
a lightbox viewer.

```ts
import { ImageLightbox } from '@tiaohsun/vue-rich-text-editor/extensions/image-lightbox'
```

```vue
<RichTextEditor v-model="content" :extensions="[ImageLightbox]" />
```

### Layout blocks (`grid`, `flex-columns`)

Two opt-in multi-column layout blocks. Multi-column layout is not a core feature of
CKEditor 5 or TinyMCE either, so these ship as optional extensions rather than
defaults.

- **`grid`** — a responsive grid with separate desktop (1–6) and mobile (1–3)
  column counts, adjustable from the block's own toolbar.
- **`flex-columns`** — two columns where either side takes the remaining width, and
  which stacks vertically in narrow containers.

```ts
import { GridExtension, createGridToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/grid'
import { FlexColumnsExtension, createFlexColumnsToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/flex-columns'
```

```vue
<RichTextEditor
  v-model="content"
  :extensions="[GridExtension, FlexColumnsExtension]"
  :toolbar-items="[...defaultToolbarItems, createGridToolbarItem(), createFlexColumnsToolbarItem()]" />
```

Both commands are also available directly: `editor.commands.insertGrid({ minColumns, maxColumns })`
and `editor.commands.insertFlexColumns({ growSide })`.

Exported HTML is self-contained — container and item styles are written inline, so
rendered content needs no stylesheet. The editor's own styling for these blocks lives
in `/styles` like everything else.

### Markdown import / export

Opt-in Markdown support built on the official [`@tiptap/markdown`](https://tiptap.dev/docs/editor/markdown).
It is an **import/export (interchange) format, not a storage format or an editing mode** —
Markdown cannot express colors, font sizes or alignment, so if Markdown entered your
`v-model` / autosave path, formatting would be lost silently. Keep storing Tiptap JSON
(or HTML) and use Markdown to bring content in and out.

```ts
import {
  MarkdownExtension,
  createExportMarkdownToolbarItem,
  createImportMarkdownToolbarItem,
} from '@tiaohsun/vue-rich-text-editor/extensions/markdown'
```

```vue
<RichTextEditor
  v-model="content"
  :extensions="[MarkdownExtension]"
  :toolbar-items="[...defaultToolbarItems, createImportMarkdownToolbarItem(), createExportMarkdownToolbarItem()]" />
```

- **Export** copies `editor.getMarkdown()` to the clipboard (falls back to a dialog for
  manual copying).
- **Import** opens a dialog where you paste Markdown or pick a `.md` file. The content is
  **inserted at the cursor** — it never replaces the document, and `Ctrl/Cmd+Z` undoes it.
- The official API is available as-is: `editor.getMarkdown()`, `editor.markdown`, and
  `{ contentType: 'markdown' }` on `setContent` / `insertContent` / initial `content`.

**Export never deletes content.** Plain content becomes plain Markdown (GFM tables,
`![alt](src)`, `==highlight==`, …). Whatever Markdown can't express is written as inline
HTML — which CommonMark allows — and restored on import through each node's own
`parseHTML`:

| Content | Markdown output |
| --- | --- |
| Text color / font size / font family | `<span style="…">**still Markdown inside**</span>` |
| Highlight with a color | `<mark …>` (no color: `==text==`) |
| Aligned paragraph / heading | `<p style="text-align: center">…</p>` |
| Image with a width or alignment | `<img …>` (otherwise `![alt](src)`) |
| Table with merged cells, multiple blocks per cell, lists or column widths | whole table as `<table>` (simple tables stay GFM) |
| YouTube, `Details`, `grid`, `flex-columns` | Pandoc-style `:::name {attrs}` blocks, as Tiptap does for `Details` |
| Your own nodes / marks without Markdown rules | their `renderHTML` output |

Notes: restoring inline HTML on import needs a DOM (it runs in the browser). Other
Markdown renderers (e.g. GitHub) usually strip `style` attributes, so colors and alignment
won't show there, but the text is all present. To give your own node a proper Markdown
syntax, add Tiptap's `renderMarkdown` / `parseMarkdown` (or `createBlockMarkdownSpec`) to it.

---

## Toolbar

The toolbar is a flat list of items. Compose your own from the defaults:

```ts
import { defaultToolbarItems, exportHtmlToolbarItem } from '@tiaohsun/vue-rich-text-editor'
import type { ToolbarItem } from '@tiaohsun/vue-rich-text-editor'

const toolbarItems: ToolbarItem[] = [
  ...defaultToolbarItems,
  { type: 'separator' },
  exportHtmlToolbarItem,
  myCustomButton,
]
```

A `ToolbarItem` is one of:

- **Button** — `{ name, icon, label, command(editor), isActive?, isDisabled? }`
- **Dropdown** — `{ type: 'dropdown', name, options, getValue(editor), command(editor, value) }`
- **Color picker** — `{ type: 'colorPicker', name, icon, label, colors, clearLabel, getValue(editor), command(editor, value), isActive? }`: a button that opens a fixed palette (used by the highlight button); `value` is `''` to remove
- **Separator** — `{ type: 'separator' }`

The font menu lists generic Western fonts only, as in CKEditor. To offer CJK fonts, change
the `fontFamily` item's options:

```ts
import { createDefaultToolbarItems, zhTW } from '@tiaohsun/vue-rich-text-editor'
import type { ToolbarItem } from '@tiaohsun/vue-rich-text-editor'

const toolbarItems: ToolbarItem[] = createDefaultToolbarItems(zhTW).map((item) =>
  item.type === 'dropdown' && item.name === 'fontFamily'
    ? { ...item, options: [{ label: 'Noto Sans TC', value: '"Noto Sans TC", sans-serif' }, ...item.options] }
    : item,
)
```

Built-in SVG icons are exported (e.g. `BoldIcon`, `ImageIcon`, …) for consistent styling.

---

## Output format

- **HTML** (`output-format="html"`, default) — convenient, but the exported markup
  may include presentational classes; best for same-stack rendering.
- **Tiptap JSON** (`output-format="json"`) — the recommended storage format. Lossless,
  stable, and not coupled to HTML serialization.

Markdown is deliberately not an output format — see [Markdown import / export](https://github.com/Tiaohsun31/vue-rich-text-editor#markdown-import--export).

---

## License

MIT — see [`LICENSE`](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/LICENSE).

All editor capabilities are provided by [Tiptap](https://tiptap.dev) (MIT) and remain
under Tiptap's licensing; Tiptap is a peer dependency, not bundled. Built-in SVG icon
paths are derived from Lucide (ISC). See
[`THIRD_PARTY_NOTICES.md`](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/THIRD_PARTY_NOTICES.md) for third-party license notices.
