# @tiaohsun/vue-rich-text-editor

> [English](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/README.md) · **繁體中文**

一個基於 [Tiptap](https://tiptap.dev) v3 的輕量 Vue 3 封裝，開箱即用。

**本套件的所有功能皆來自 Tiptap。** 我們只是把官方擴充整併成一個現成的編輯器元件
（內含 toolbar 與 bubble menu），讓你不必自己接線就能放進一個富文字編輯器。

> 本套件**刻意不另外撰寫技術文件**。凡是超出本頁範圍的需求 —— 新增 node/mark、自訂
> 命令、快捷鍵、node view、schema 等 —— 請直接使用 Tiptap，並查閱
> [Tiptap 官方文件](https://tiptap.dev/docs)。本套件不發明自己的外掛系統；擴充方式
> 與你擴充任何 Tiptap 編輯器**完全一致**。

---

## 功能

以下全部由 Tiptap 提供，這裡只是預先接好：

- 標題、粗體/斜體/底線/刪除線、引用、清單（縮排按鈕，或 `Tab`／`Shift+Tab`）、行內程式碼（文字 bubble menu）與程式碼區塊（工具列）、分隔線
- 連結（附連結 bubble menu）；`Ctrl/Cmd+K` 新增連結，游標在連結上時編輯
- 表格（插入/合併/拆分，附表格 bubble menu）
- 圖片 —— 可縮放/可對齊的 node view，附圖片 bubble menu
- YouTube 內嵌 —— 可縮放/可對齊的 node view，附影片 bubble menu
- 文字對齊、文字顏色、字型、字級、螢光標記（色盤）
- 清除格式（`Ctrl/Cmd+\`）—— 清掉行內樣式與對齊，保留連結與區塊類型（標題、清單、引用），
  同 CKEditor 5 的 Remove Format
- 折疊區塊：採官方 `Details` 擴充（輸出原生 `<details>`），附工具列按鈕
- Placeholder，及 `Ctrl/Cmd+Shift+Enter` 跳出引用/表格
- 可設定的 toolbar 與 文字/表格/圖片/影片/連結 bubble menu
- 輸出為 **HTML** 或 **Tiptap JSON**

選用（需自行載入）擴充：圖片上傳 handler、文字燈箱、圖片燈箱、版面區塊、Markdown 匯入／匯出。

---

## 安裝

```bash
npm i @tiaohsun/vue-rich-text-editor
# 或：pnpm add @tiaohsun/vue-rich-text-editor
```

以下 peer 依賴需一併安裝（刻意維持單一份，避免重複的 ProseMirror/Tiptap 實例）：

```bash
npm i vue@^3.5 @tiptap/core@^3.27.3 @tiptap/pm@^3.27.3 @tiptap/vue-3@^3.27.3
```

Tiptap 要求所有 `@tiptap/*` 套件維持**同一版本**，升級時請一起升（例如 `pnpm up "@tiptap/*"`）。

---

## 快速開始

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RichTextEditor } from '@tiaohsun/vue-rich-text-editor'
import '@tiaohsun/vue-rich-text-editor/styles'

const content = ref('') // 預設為 HTML 字串
</script>

<template>
  <RichTextEditor v-model="content" placeholder="開始輸入…" />
</template>
```

改以 Tiptap JSON 儲存（建議）：

```vue
<RichTextEditor v-model="doc" output-format="json" />
```

唯讀渲染（例如顯示已儲存內容）：

```vue
<RichTextEditor :model-value="content" readonly />
```

---

## `<RichTextEditor>` props

| Prop                | 型別                                            | 預設     | 說明                                                  |
| ------------------- | ----------------------------------------------- | -------- | ----------------------------------------------------- |
| `modelValue`        | `string \| JSONContent \| null`                 | `''`     | `v-model`。HTML 字串，或當 `output-format="json"` 時為 Tiptap JSON。 |
| `outputFormat`      | `'html' \| 'json'`                              | `'html'` | `update:modelValue` 送出的格式。                      |
| `extensions`        | `Extensions`                                    | `[]`     | 追加在預設集之後的 Tiptap 擴充。                      |
| `resolveExtensions` | `(ctx) => Extensions`                           | —        | 完全取代預設擴充集。                                  |
| `toolbarItems`      | `ToolbarItem[]`                                 | 預設     | 覆寫 toolbar（見下方）。                              |
| `placeholder`       | `string`                                        | —        | placeholder 文字。                                    |
| `readonly`          | `boolean`                                       | `false`  | 停用編輯；隱藏 toolbar 與 bubble menu。               |
| `stickyToolbar`     | `boolean`                                       | `true`   | 把 toolbar 釘在捲動容器頂端（見下方）。               |
| `theme`             | `'light' \| 'dark' \| 'auto'`                   | `'light'` | 介面主題；`auto` 依系統設定切換（見下方）。          |

### 取得 editor 實例

Tiptap 的 `editor` 實例透過 template ref 對外暴露（元件掛載前為 `undefined`），例如呼叫 `editor.getJSON()`、`editor.getMarkdown()`：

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

選用擴充的 bubble menu 放進 `#menus` slot（slot props：`{ editor }`）。它渲染在編輯器內部，因此會使用編輯器的對話框與語系；與內建 bubble menu 一樣，`readonly` 時不渲染。用法見下方〈文字燈箱〉。

### Sticky toolbar

Toolbar 會釘在「實際在捲動的那一層」頂端——可能是頁面，也可能是最近的可捲動祖先
（modal 內容區、可捲動面板）。長文編輯時不必再往回捲才找得到工具列；行為對齊
CKEditor 5 classic editor 與 TinyMCE 的 `toolbar_sticky`。

若頁面有 `position: fixed` / `sticky` 的頂欄會蓋住 toolbar，用 CSS 變數設偏移量——
概念同 CKEditor 的 `ui.viewportOffset.top` 與 TinyMCE 的 `toolbar_sticky_offset`，
和它們一樣預設為 `0`：

```css
.my-editor-wrapper {
	--rte-toolbar-offset: 64px;
}
```

要完全關閉就傳 `:sticky-toolbar="false"`。

> 前提：捲動容器與編輯器之間不能有 `overflow: hidden` 的祖先，否則 sticky 會被關在
> 那一層裡面。`overflow: clip` 與 `overflow: auto/scroll` 都沒問題。

### 淺色／深色主題

```vue
<RichTextEditor v-model="content" theme="auto" />
```

- `light`（預設）—— 淺色介面；內容區沿用宿主頁面的底色與文字色，與先前版本相同。
- `dark` —— 深色的工具列、對話框與控制項，內容區也是深色。
- `auto` —— 依系統 `prefers-color-scheme` 即時切換。

預設維持 `light`：網站只有淺色時，系統為深色的訪客才不會突然看到一塊深色編輯器（CKEditor 5、TinyMCE 預設也是淺色）。宿主有自己的主題開關時直接綁定即可：`:theme="isDark ? 'dark' : 'light'"`。

主題只影響編輯介面，儲存的內容與匯出的 HTML 不變。深色模式下螢光標記內的文字改為深色，在淺色螢光底上才看得清楚。

所有顏色都是 `.rte-editor` 上的 CSS 變數，不用 prop 也能自訂配色：

```css
.my-editor-wrapper .rte-editor {
	--rte-accent: #7c3aed;
	--rte-link: #7c3aed;
}
```

主要 token：`--rte-bg`、`--rte-bg-subtle`（工具列、表頭）、`--rte-bg-muted`、`--rte-border`、`--rte-text`、`--rte-text-secondary`、`--rte-text-muted`、`--rte-accent`、`--rte-link`、`--rte-highlight`、`--rte-danger`。完整清單見 [`editor.css`](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/src/styles/editor.css) 開頭。

---

## 擴充（Tiptap 原生作法）

`extensions` 就是一個原生 Tiptap 擴充陣列，會追加在內建集之後：

```vue
<script setup lang="ts">
import { RichTextEditor } from '@tiaohsun/vue-rich-text-editor'
import MyExtension from './MyExtension' // 一般的 Node/Mark/Extension.create(...)
</script>

<template>
  <RichTextEditor v-model="content" :extensions="[MyExtension]" />
</template>
```

需要完全掌控預設集？用 `resolveExtensions`：

```ts
import { createDefaultExtensions } from '@tiaohsun/vue-rich-text-editor'

const resolve = () => [
  ...createDefaultExtensions({ placeholder: '…' }),
  // 自行增刪、調整順序
]
```

`resolveExtensions` 收到的預設集已套用編輯器的語系。自行呼叫 `createDefaultExtensions` 時，
節點上的文字（例如折疊區塊的展開鈕）要傳 `messages`（例如套件匯出的 `en`），未傳時為 `zh-TW`。

> 撰寫擴充本身（node、mark、命令、node view）就是純 Tiptap ——
> 請見 [Tiptap 文件](https://tiptap.dev/docs/editor/extensions/custom-extensions)。

---

## 選用擴充

以 subpath 匯入，在你選用之前不會進入核心 bundle。

### 圖片上傳

```ts
import { ImageUploadExtension, imageUploadToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/image-upload'
import type { ImageUploadHandler } from '@tiaohsun/vue-rich-text-editor/extensions/image-upload'

const upload: ImageUploadHandler = async (file) => {
  const url = await uploadSomewhere(file) // 你的儲存（R2、S3…）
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

### 文字燈箱（Text lightbox）

把選取的文字包成 `<a data-lightbox="true" data-lightbox-type="text" …>`。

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

游標停在燈箱內時會出現 `LightboxBubbleMenu`，顯示圖片網址並提供編輯、移除按鈕。請掛在 `#menus` slot 內，才會使用編輯器的對話框與語系。

### 圖片燈箱（Image lightbox）

在圖片上加 `lightbox` 屬性。標記開啟後，圖片會輸出 `data-lightbox="true"` /
`data-lightbox-src` / `data-lightbox-alt`，供前台燈箱套件讀取。

此擴充只產生「標記契約」，本身不會顯示燈箱。**屬於 opt-in**：未載入時，圖片
BubbleMenu 的燈箱開關按鈕與編輯器內的 🔍 標記都不會出現。請僅在前台確實接了
燈箱檢視器時才載入。

```ts
import { ImageLightbox } from '@tiaohsun/vue-rich-text-editor/extensions/image-lightbox'
```

```vue
<RichTextEditor v-model="content" :extensions="[ImageLightbox]" />
```

### 版面區塊（`grid`、`flex-columns`）

兩個 opt-in 的多欄排版區塊。多欄排版並非 CKEditor 5 / TinyMCE 的核心功能（兩者都得裝外掛），因此走 optional extension、不放進預設組合。

- **`grid`** —— 響應式網格，桌面（1–6）與手機（1–3）欄數分開設定，可從區塊自己的工具列調整。
- **`flex-columns`** —— 雙欄版型，可指定哪一側佔滿剩餘寬度，窄容器自動上下排列。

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

也可直接下命令：`editor.commands.insertGrid({ minColumns, maxColumns })`、`editor.commands.insertFlexColumns({ growSide })`。

**匯出 HTML 自帶版面**——容器與項目的樣式都寫成 inline style，前台渲染不需要載任何 CSS；編輯器內的樣式則跟其他部分一樣放在 `/styles`。

### Markdown 匯入／匯出

以官方 [`@tiptap/markdown`](https://tiptap.dev/docs/editor/markdown) 為基礎的選用功能。定位是**匯入／匯出（交換格式），不是儲存格式也不是編輯模式**——Markdown 表達不了顏色、字級、對齊，若進入 `v-model` / 自動儲存流程，格式會無聲遺失。請維持以 Tiptap JSON（或 HTML）儲存，用 Markdown 進出內容。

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

- **匯出**：把 `editor.getMarkdown()` 複製到剪貼簿（無法寫入時改以對話框顯示供手動複製）。
- **匯入**：對話框內可直接貼上 Markdown，或選擇 `.md` 檔；內容**插入到游標位置**，不取代整份文件，可用 `Ctrl/Cmd+Z` 復原。
- 官方 API 照常可用：`editor.getMarkdown()`、`editor.markdown`，以及 `setContent` / `insertContent` / 初始 `content` 的 `{ contentType: 'markdown' }`。

**匯出不刪內容。** 一般內容輸出成純 Markdown（GFM 表格、`![alt](src)`、`==螢光==`…）；Markdown 表達不了的部分輸出成內嵌 HTML（CommonMark 允許），匯入時由各節點自己的 `parseHTML` 還原：

| 內容 | Markdown 輸出 |
| --- | --- |
| 文字顏色／字級／字型 | `<span style="…">**內層仍是 Markdown**</span>` |
| 帶顏色的螢光標記 | `<mark …>`（無顏色：`==text==`） |
| 有對齊的段落／標題 | `<p style="text-align: center">…</p>` |
| 有寬度或對齊的圖片 | `<img …>`（否則 `![alt](src)`） |
| 含合併儲存格、多段落、清單或欄寬的表格 | 整張輸出 `<table>`（簡單表格維持 GFM） |
| YouTube、`Details`、`grid`、`flex-columns` | Pandoc 風格的 `:::name {attrs}` 區塊（同官方 `Details` 的做法） |
| 宿主自訂、沒有 Markdown 規則的節點／mark | 輸出其 `renderHTML` 結果 |

注意：匯入時還原內嵌 HTML 需要 DOM（在瀏覽器中執行）。其他 Markdown 渲染器（例如 GitHub）通常會濾掉 `style` 屬性，顏色與對齊不會顯示，但文字內容都在。要讓自訂節點有正式的 Markdown 語法，可在節點上加 Tiptap 的 `renderMarkdown` / `parseMarkdown`（或 `createBlockMarkdownSpec`）。

---

## Toolbar

Toolbar 是一個扁平的項目清單，可從預設組合出自己的版本：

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

`ToolbarItem` 為下列其一：

- **Button** —— `{ name, icon, label, command(editor), isActive?, isDisabled? }`
- **Dropdown** —— `{ type: 'dropdown', name, options, getValue(editor), command(editor, value) }`
- **Color picker** —— `{ type: 'colorPicker', name, icon, label, colors, clearLabel, getValue(editor), command(editor, value), isActive? }`：按下開啟固定色盤的按鈕（螢光筆使用）；`value` 為 `''` 代表移除
- **Separator** —— `{ type: 'separator' }`

字型選單只列通用西文字型（同 CKEditor）。要提供中文字型，改 `fontFamily` 項目的 options：

```ts
import { createDefaultToolbarItems, zhTW } from '@tiaohsun/vue-rich-text-editor'
import type { ToolbarItem } from '@tiaohsun/vue-rich-text-editor'

const toolbarItems: ToolbarItem[] = createDefaultToolbarItems(zhTW).map((item) =>
  item.type === 'dropdown' && item.name === 'fontFamily'
    ? { ...item, options: [{ label: '思源黑體', value: '"Noto Sans TC", sans-serif' }, ...item.options] }
    : item,
)
```

內建 SVG icon 皆有匯出（如 `BoldIcon`、`ImageIcon`…），方便維持一致風格。

---

## 輸出格式

- **HTML**（`output-format="html"`，預設）—— 方便，但匯出標記可能含表現用 class，
  適合同技術棧渲染。
- **Tiptap JSON**（`output-format="json"`）—— 建議的儲存格式。無損、穩定，且不綁定
  HTML 序列化。

Markdown 刻意不作為輸出格式——見 [Markdown 匯入／匯出](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/README.zh-TW.md#markdown-匯入匯出)。

---

## 授權

MIT —— 見 [`LICENSE`](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/LICENSE)。

所有編輯能力均由 [Tiptap](https://tiptap.dev)（MIT）提供並沿用其授權；Tiptap 為 peer 依賴、不打包進本套件。內建 SVG icon path 衍生自 Lucide（ISC）。第三方授權聲明見 [`THIRD_PARTY_NOTICES.md`](https://github.com/Tiaohsun31/vue-rich-text-editor/blob/main/THIRD_PARTY_NOTICES.md)。
