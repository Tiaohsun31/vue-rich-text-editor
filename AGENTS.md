# @tiaohsun/vue-rich-text-editor 開發指南

> 本套件 coding agent 指南的**單一事實來源**，Claude Code 與 Codex 共用。`CLAUDE.md` 只有一行 `@AGENTS.md` 引用本檔：**要改指南就直接改 `AGENTS.md`**，不要在 `CLAUDE.md` 加內容。
>
> 本 repo 是套件的唯一原始碼來源，宿主專案一律透過 npm 安裝使用。**請以「獨立、通用套件」的心態維護**：不得帶入任何宿主專案的業務或情境假設。

## 定位（初衷，改任何東西前先回到這裡）

**一層薄薄的 Vue 3 封裝，把 Tiptap v3 包成開箱即用的編輯器元件。** 通用、框架無關、可獨立發布 npm。

核心原則（優先序）：

1. **Tiptap 有的功能優先採用**，不足才補自訂 extension——不重造輪子。
2. **向知名編輯器（CKEditor / TinyMCE / Google Docs）的預設行為看齊**，以「使用者不困惑」為準，不做冷門或帶情境假設的選項。
3. **零基礎設施依賴**：不假設宿主技術棧、不綁定特定後端 / 儲存 / CSS 框架。

## 依賴邊界（鐵律）

- `@tiptap/core`、`@tiptap/pm`、`@tiptap/vue-3`、`vue` 為 **peerDependencies**（devDependencies 僅供本地開發）。其餘 tiptap extensions 與 `@floating-ui/dom` 為 dependencies。
- **禁止** import：任何 CSS 框架（Tailwind 等）、任何宿主專案的套件、任何假設特定後端 / 儲存 / 媒體服務的程式碼。
- 樣式只用純 CSS（`src/styles/editor.css`）。
- 上傳、媒體庫等需要基礎設施的功能，只透過 **handler / configure 介面**注入（見「擴充方式」），實作留給宿主 app。

## 歸屬原則（一個功能該放哪）

| 放本套件 | 留給宿主 app |
| --- | --- |
| 輸出框架無關、零基礎設施依賴的通用功能 | 假設了特定 CSS 框架（如 Tailwind class 輸出）的節點 |
| optional extensions（image-upload / lightbox / image-lightbox / grid / flex-columns / markdown） | 依賴特定儲存 / 媒體 API（如檔案上傳實作、媒體庫 picker） |
| 只定義介面（handler / configure），不含實作 | 上述介面的實際實作 |

判斷法：**只要假設了宿主的技術棧或基礎設施，就不放本套件——改成一個 configure/handler 介面，讓宿主注入。**

## 目錄結構

```
src/
  components/   RichTextEditor.vue（主入口）、EditorToolbar.vue、RteDialog.vue
  menus/        TextBubbleMenu / TableBubbleMenu / ImageBubbleMenu / YoutubeBubbleMenu / LinkBubbleMenu
  presets/      createDefaultExtensions.ts（預設 extension 組合）
  extensions/   optional（subpath export）：image-upload / lightbox / image-lightbox / grid / flex-columns / markdown
  nodes/        ResizableImage、ResizableYoutube（縮放 + 對齊 NodeView）
  toolbar/      types.ts（ToolbarItem）、defaultToolbarItems.ts
  dialog/       dialog.ts（createRteDialog / promptWithFallback，取代 window.prompt/alert）、link.ts（各入口共用的連結流程）
  i18n/         zh-TW / zh-CN / en + types.ts + index.ts
  icons/        自繪 inline SVG（統一 16px，對外匯出供宿主 toolbar 共用）
  types/        editor / upload / content
  styles/       editor.css（純 CSS）
tests/          vitest 單元測試（happy-dom）
playground/     本地實機測試頁（pnpm dev），以套件名稱 import src/，不進 build、不隨 npm 發布
```

## 公開 API（`src/index.ts`）

- 元件：`RichTextEditor`
- 擴充組合：`createDefaultExtensions`、`FontSize`（re-export 自 `@tiptap/extension-text-style`）
- Toolbar：`defaultToolbarItems`、`exportHtmlToolbarItem`、`createDefaultToolbarItems(t)`、`createExportHtmlToolbarItem(t)` 及型別
- i18n：`locales`、`resolveMessages`、`rteMessagesKey`、`zhTW`/`zhCN`/`en`、型別 `RteLocale`/`RteMessages`
- Dialog：`createRteDialog`、`rteDialogKey`、`promptWithFallback`、`promptLinkWithFallback`、`promptTextWithFallback`、`alertWithFallback` 及型別（含 `ToolbarContext` 用到的 `PromptFn` / `LinkPromptFn` / `TextPromptFn` 與其 options / result）
- 型別：`RichTextEditorOptions`、`RichTextEditorContext`、`ImageUploadHandler`、`EditorContent`
- Icons：`export * from './icons'`

Optional extensions 走 subpath：`@tiaohsun/vue-rich-text-editor/extensions/{image-upload|lightbox|image-lightbox|grid|flex-columns|markdown}`、樣式走 `/styles`。

## 核心設計要點

### `RichTextEditor.vue` props

`modelValue`（v-model）、`extensions`（追加）、`resolveExtensions`（完全接管預設組合）、`toolbarItems`、`placeholder`、`readonly`、`stickyToolbar`（預設 `true`）、`theme: 'light'（預設）| 'dark' | 'auto'`、`outputFormat: 'html'（預設）| 'json'`、`locale`（預設 `zh-TW`）、`messages`（覆寫個別文案）。

- extensions 組法：`props.resolveExtensions ? resolveExtensions({ extensions: defaultExts }) : [...defaultExts, ...(props.extensions ?? [])]`。
- `readonly` 時不掛 toolbar / bubble menus / dialog（含 `#menus` slot）。
- 對宿主暴露：`defineExpose({ editor })`（template ref 取 Tiptap editor，掛載前為 `undefined`）；`#menus="{ editor }"` slot 給選用 extension 的 bubble menu（如 `LightboxBubbleMenu`），位於 provide 範圍內才拿得到對話框服務與 i18n——**別讓宿主把 menu 掛在元件外**。

### `createDefaultExtensions`

StarterKit（v3 內建 Underline；Link 關掉改另外加，見下方）、Link、ResizableImage、Table 家族、ResizableYoutube、TextAlign、TextStyle/Color/FontFamily/FontSize、Highlight、Details（官方折疊，`persist:false`；工具列 `details` 鈕以 `setDetails`／`unsetDetails` 切換；插入後由 `openCurrentDetails` 點 NodeView 的展開鈕自動展開——`persist:false` 沒有 `open` 屬性可設，這依賴官方 NodeView 的 DOM 結構，升級 `@tiptap/extension-details` 要回歸測試）、Placeholder、ExitBlock（Ctrl+Shift+Enter 跳出 blockquote/table）、ClearFormatting（`clearFormatting()` 指令 + `Mod-\`）。

**介面文字**：`createDefaultExtensions({ messages })` 帶語系（預設 zh-TW），用於 placeholder 與 Details 展開鈕的 `aria-label` 這類寫在節點上的文字；`RichTextEditor` 傳入目前語系。NodeView 內的文字用 `inject(rteMessagesKey, zhTW)`。

**清除格式**：對齊 CKEditor 5 RemoveFormat——`unsetAllMarks()` + `unsetTextAlign()`，保留連結、**不用 `clearNodes()`**（標題、清單是結構不是格式）。保留連結靠 Link 的 `clearable: false`，因此 Link 從 StarterKit 拆出來另外加（`StarterKit.configure({ link: false })` + `Link.extend({ clearable: false })`），連帶宿主自己呼叫 `unsetAllMarks()` 也不會清掉連結。

**Link 設定**（`Link.extend({ clearable: false }).configure(...)`）：`openOnClick:false`、`autolink:true`、`defaultProtocol:'https'`、`HTMLAttributes:{ target:null, rel:null }`。預設**同頁開啟、不加 nofollow**（中性預設）；「另開視窗」為逐條 opt-in，勾選時由連結 UI 補 `target=_blank` + `rel=noopener noreferrer`（見「連結行為」）。

### 主題（theme）與顏色 token

- 所有顏色都是 `.rte-editor` 上的 `--rte-*` 變數（定義在 `editor.css` 開頭），**新增樣式不要寫死顏色**，用既有 token；需要新 token 時淺色、`dark`、`auto` 三處都要補。
- `theme` 寫成根元素的 `data-rte-theme`；`auto` 用 `@media (prefers-color-scheme: dark)`，不用 JS。深色 token 因此在 dark 與 auto 兩段重複，`tests/theme.test.ts` 會比對兩段一致、深色涵蓋所有淺色 token、用到的 token 都有定義。
- **預設 `light`**，對齊 CKEditor 5 / TinyMCE；預設 `auto` 會讓只有淺色的宿主頁面突然出現深色編輯器。`light` 時內容區不設底色與文字色（沿用宿主），`dark` 才設。
- 不用 `light-dark()`：Safari 17.5 以前不支援，而自訂屬性無法靠前一行宣告 fallback（值在使用時才判定無效）。
- bubble menu、圖片 badge 本來就是深色元件，不隨主題變動；陰影也不分主題。
- 程式碼區塊**隨主題**：用 `--rte-bg-muted` / `--rte-text`，淺色為灰底（對齊 CKEditor 5 / Google Docs），深色為深底淺字。曾經固定深色，在淺色頁面上顯得突兀而改掉。
- 多色螢光的 renderHTML 會寫 inline `color: inherit`，深色模式下螢光內文要 `!important` 改深色字才讀得清楚。

### Toolbar registry

`ToolbarItem = ToolbarButton | ToolbarSeparator | ToolbarDropdown | ToolbarColorPicker`。command 簽章 `(editor, ctx?: ToolbarContext)`，`ctx` 帶 `{ t, prompt, promptLink, promptText?, alert }`。工具列文案一律走 i18n（用 `createDefaultToolbarItems(t)` 工廠，別寫死字串）。

**螢光筆是固定色盤**（`ToolbarColorPicker`，元件 `ToolbarColorPicker.vue`）：只給淺色、附「移除螢光」，同 CKEditor 的螢光筆下拉；不用原生取色器，免得選到蓋過文字的深色。文字顏色鈕仍是原生取色器，要改成色盤可共用同一種項目。

**字型選單只列通用西文字型**（同 CKEditor 預設），不放任何 CJK 字型——那是語系假設，由宿主改 `fontFamily` 的 options 加入（README 有範例）。改字型清單時，既有選項的 `value` 不要動，否則舊文件的字型不會顯示為選取。

**不內建**上標／下標、待辦清單、字數統計：官方都有 extension，CKEditor／TinyMCE 預設也不開，宿主用 `:extensions` 自行加入。

**縮排鈕（`outdent` / `indent`）只作用於清單項目**，放在清單按鈕後面、不在清單時停用。對齊 CKEditor 5 只載 Indent + List、不載 IndentBlock 的設定。曾評估過另外兩條路，暫不採用：段落縮排（TinyMCE / Google Docs 的做法）在 Tiptap 開源版沒有，要自寫 extension、新增匯出格式與 Markdown 規則；只在清單內才出現的情境式選單（WordPress 的做法）需要新的浮動選單。要改之前先回頭看這段。

### Bubble menus（Text / Table / Image / Link）

v3 改用 `@tiptap/vue-3/menus`（Floating UI），prop 用 `:options`（非舊 `:tippy-options`），依賴 `@floating-ui/dom`。

### 連結行為（新建與編輯一致）

四個入口——工具列 link 鈕、`TextBubbleMenu`、`LinkBubbleMenu`、Ctrl/⌘+K——都走 `src/dialog/link.ts`（`promptNewLink` / `promptEditLink` / `openLinkDialog`，內部用 `promptLinkWithFallback`），**別在元件裡另寫一份**。彈出帶「另開視窗」勾選框的對話框，統一以下列方式寫入：

```ts
setLink({
  href,
  target: openInNewTab ? '_blank' : null,
  rel: openInNewTab ? 'noopener noreferrer' : null,
})
```

- **沒有選取文字時新增連結**：插入網址文字並設為連結（同 CKEditor / Google Docs），之後 `unsetMark('link')` 清掉 stored mark——Link 在 `autolink:true` 時是 inclusive，不清的話接著輸入的字會併進連結。先插純文字再 `setLink`，讓 `setLink` 擋掉不允許的協定（`javascript:`）。
- **網址補協定**：`normalizeLinkHref` 照 CKEditor `link.defaultProtocol` 的規則——`word:` 或非文字字元（`/`、`#`、`?`、`.`）開頭的不動，email 補 `mailto:`，其餘補 Link 設定的 `defaultProtocol`（本套件為 `https`）。Tiptap 的 `defaultProtocol` 只作用在 autolink／貼上，`setLink()` 不補。沒選取時插入的文字是使用者輸入的原文，只有 href 補協定。已知限制同 CKEditor：`localhost:3000` 會被當成已有協定。
- **Ctrl/⌘+K**：在連結上編輯（預填網址），否則新增。快捷鍵需要對話框服務，所以在 `RichTextEditor.vue` 裡建 `rteLinkShortcut` extension、附加在 `resolveExtensions` 結果之後；唯讀或 schema 沒有 link 時回傳 `false`，讓瀏覽器照常處理。工具列 link 鈕維持「在連結上就移除」。

`rel` 不對使用者暴露、也不提供 `nofollow`（對齊 CKEditor `openInNewTab` decorator / TinyMCE）。`mailto:` / `tel:` 不特別處理——Tiptap 預設協定白名單已含,貼上 / 輸入即可用。

### Sticky toolbar

`stickyToolbar` 預設 `true`，由 `EditorToolbar` 掛上 `.rte-toolbar--sticky`（`position: sticky` + `top: var(--rte-toolbar-offset, 0px)` + `z-index: 20`）。

- **`.rte-editor` 必須是 `overflow: clip` 不能是 `hidden`**——`hidden` 會讓它變成 scroll container，sticky 就只黏在編輯器自己身上、對外層捲動容器無效（保留 `overflow: hidden` 在前一行當 Safari < 16 的 fallback）。同理，宿主在捲動容器與編輯器之間放 `overflow: hidden` 也會失效。
- offset 走 CSS 變數而非 prop，預設 `0`，對齊 CKEditor `ui.viewportOffset.top` 與 TinyMCE `toolbar_sticky_offset`——宿主頂欄高度是宿主的事，不寫進套件。
- BubbleMenu 的浮層容器（`.rte-bubble-root`，由 fallthrough class 掛在 Floating UI 的根 div 上，執行期被 append 進 `.rte-content`）需 `z-index: 25` 壓過 toolbar，否則貼齊頂端時會被蓋住。
- **sticky 的 `top` 是相對捲動容器的 content box**（已扣掉 padding），不是可視頂端。宿主捲動容器有 `padding-top` 時，工具列會停在低那麼多的位置，中間那條縫會露出底下捲動的內容。用 `.rte-toolbar--sticky::before`（往上延伸的同色遮罩）補起來——未吸附時它落在 `.rte-editor` 的 `overflow: clip` 範圍外，看不到。**不要求宿主改自己的 padding 結構。**

### 版面節點（grid / flex-columns，optional）

多欄排版**不是** CKEditor 5 / TinyMCE 的核心功能（兩者都得裝外掛），因此走 optional subpath、不進 `createDefaultExtensions`。

- 節點名一律加 `rte` 前綴：`rteGrid`/`rteGridCell`、`rteFlexColumns`/`rteFlexColumn`，HTML 標記為 `data-type="rte-grid"` / `data-type="rte-flex-columns"`。**Tiptap 對重複 extension 名稱只 `console.warn`，然後讓陣列後者靜默覆蓋前者**——通用名（`gridItem`、`flexItem`）撞到宿主自訂節點極難查，所以一律前綴。同理，匯出的子節點 class 也是 `rte-grid-cell` / `rte-flex-column`，不用通用的 `grid-item` / `flex-item`。**節點名存在 Tiptap JSON 裡，之後再改要配資料 migration。**
- **匯出 HTML 自帶 inline style**（grid 用 `auto-fit minmax`、flex 用 `flex-wrap` + item `min-width`），前台不需要載任何 CSS；編輯與唯讀預覽才走 NodeView + `editor.css`。
- 編輯畫面的 flex 換行用 `@container`，**匯出端刻意改用 `flex-wrap` + `min-width`**（匯出不需要 container query 支援）。兩條路徑機制不同是刻意的，別「順手統一」。
- `insertGrid` / `insertFlexColumns` 只種空段落，不塞任何預設文案——避免把語系假設寫進節點。
- NodeView 的 `editable` 一律用 `ref` + `editor.on('update')`，不要用 `computed`（見「影片行為」最後一條）。

### 影片行為（YouTube）

官方 `@tiptap/extension-youtube` 只輸出 `div[data-youtube-video] > iframe`，沒有對齊屬性也沒有 NodeView，因此本套件用 `ResizableYoutube`（`Youtube.extend`）補齊：

- **點擊選取而非播放**：跨來源 iframe 會吃掉 `mousedown`，ProseMirror 收不到事件就不會產生 `NodeSelection`，bubble menu 也永遠無法觸發。編輯時由 NodeView 讓 iframe `pointer-events:none`；唯讀時恢復可播放。
- **對齊 / 寬度**：新增 `align`（`left`/`center`/`right`）與 `size`（百分比字串）兩個 attr。**不能靠 `TextAlign`**——官方 `renderHTML` 把 `HTMLAttributes` 併進 iframe 而非外層 div，`text-align` 會落在錯的元素上。輸出時 `align`/`size` 寫成外層 div 的 `data-align` + inline `width`/`margin`，匯出的 HTML 不依賴編輯器 CSS。
- `renderHTML` 以 `this.parent?.(props)` 取回官方輸出再加工，不複製 embed URL 組裝邏輯；NodeView 端則用官方匯出的 `getEmbedUrlFromYoutubeUrl` 依 `options` 組 URL。
- `editor.isEditable` **不是響應式來源**（NodeView 內用 `computed` 會停在建立當下的值）；需要跟著 `readonly` 變動的狀態改用 `ref` + `editor.on('update')` 同步。

### Markdown 匯入／匯出（optional）

**定位是匯入／匯出（交換格式），不是儲存格式、不是 v-model `outputFormat`、也不是所見即所得↔原始碼的模式切換。** Markdown 表達不了顏色、字級、對齊；一旦進入 v-model / 自動儲存流程，格式會無聲遺失。官方文件與 demo 也只把它當轉換 API（手動 Parse / Extract 按鈕）。要做模式切換，前提是匯入匯出已無損，且另行設計。

- `MarkdownExtension` = 官方 `Markdown.extend`，**整段取代官方 `onBeforeCreate`**（只差在建 MarkdownManager 時帶入補強規則與獨立 `marked` 實例；掛 `editor.markdown` / `getMarkdown`、初始 `contentType` 的邏輯照抄官方）。升級 `@tiptap/markdown` 時要對照官方 `onBeforeCreate` 有無變動。
- **獨立 `marked` 實例**：官方預設用全域 `marked`，每建一個編輯器就再 `use()` 一次 tokenizer，SPA 反覆建編輯器會累積。
- **匯出不刪內容**是核心不變量：官方對沒有 `renderMarkdown` 的節點連同子內容輸出空字串、mark 丟格式。補強規則在 `overrides.ts` 的 `prepareMarkdownExtensions`：Markdown 表達不了的一律輸出 schema `renderHTML` 產生的 HTML（textStyle、帶色 highlight、有 textAlign 的區塊、有寬度／對齊的圖片、非 GFM 能表達的表格、宿主沒規則的節點／mark），匯入時由各節點 `parseHTML` 還原。
- 補強規則用 **`ext.extend({ renderMarkdown })` 替換原 extension**、只交給 MarkdownManager（`this.parent` 取原規則）。**別改成加同名 stub extension**：MarkdownManager 也拿這份清單做 `generateJSON` / `getSchema`（HTML 解析），同名 stub 會觸發重複名稱並覆蓋真節點，且打亂 mark 的 rank（巢狀順序）。
- marked 會把 `<span>`、內文、`</span>` 拆成三個 token，官方再拼回 HTML 解析，**內文的 Markdown 會變純文字**。所以每種 HTML mark 標籤都配一個成對標籤 tokenizer（`htmlTagTokenizer.ts`，做法同官方 Underline 的 `<u>`），外層標籤交 schema parseDOM 判斷 mark。
- 本套件節點自帶規則（`renderMarkdown` 是 `@tiptap/core` 欄位，沒掛 MarkdownExtension 時無作用）：YouTube 沿用官方 `:::youtube`、只補 `align`/`size` 進允許清單；grid / flex-columns 用 `createBlockMarkdownSpec`（同官方 Details）。**Pandoc 屬性一律是字串**，數值／布林屬性要在 `parseAttributes` 轉型，否則 JSON 混入 `"2"`。
- 匯入一律**插入游標位置**（`markdownToInsertable`：只有單一段落時插入行內內容，避免把目前段落切成三段），不取代整份文件。
- 產生 HTML 一律走 `htmlString.ts`（toDOM spec 直接字串化，不經 DOM）。ProseMirror 為了符合 CSP 經 CSSOM 設定 `style`，瀏覽器會把 `#dc2626` 正規化成 `rgb(220, 38, 38)`，`getHTML()` / `getHTMLFromFragment` 也一樣；happy-dom 不會正規化，**單元測試抓不到**，要在 playground 的「Markdown 來回檢查」確認。
- 匯出不需要 DOM；匯入時還原內嵌 HTML 需要 DOM，無 DOM（SSR）時官方把 HTML 當純文字。

### i18n

三語系 `zh-TW`/`zh-CN`/`en`，`resolveMessages(locale, overrides)` 合併覆寫，經 `rteMessagesKey` provide 給 toolbar 與 bubble menus。
**新增任何 UI 文字時：`i18n/types.ts` 加 key，且 `zh-TW`/`zh-CN`/`en` 三個檔都要補**，否則 type-check 會擋。

### Dialog

`RteDialog.vue`（editor 內覆蓋層，Enter/Esc）取代所有 `window.prompt/alert`。四種開法：`prompt`（純文字）、`promptLink`（文字 + 勾選框，回傳 `{ url, openInNewTab }`）、`promptText`（多行 textarea，可附「選擇檔案」把文字檔讀進輸入框；Ctrl/⌘+Enter 確定）、`alert`。外部 / toolbar item 用 `promptWithFallback` / `promptLinkWithFallback` / `promptTextWithFallback` / `alertWithFallback`（無服務時退回原生）。`ToolbarContext.promptText` 是選用欄位（不破壞自建 ctx 的宿主），一律經 `promptTextWithFallback` 呼叫。

### Icons

全用自繪 inline SVG，CSS 強制 16px，對外匯出讓宿主 toolbar 共用，**不混用第三方 icon set**。

## 儲存格式

- 主格式 **Tiptap JSON**（`outputFormat: 'json'`）；HTML 僅供匯出（`exportHtmlToolbarItem` → `getHTML()`）；Markdown 只做匯入／匯出，不提供 `outputFormat: 'markdown'`（見「Markdown 匯入／匯出」）。
- NodeView 不影響儲存：文件只見 `type + attrs + content`。

## 擴充方式

寫**原生** Tiptap `Node.create` / `Mark.create` / `Extension.create`（或 `X.extend`），透過 `:extensions` 追加或 `:resolveExtensions` 完全接管。不自造封閉 plugin 系統。需要基礎設施的功能一律以 `configure({ handler })` 注入介面（例如 `ImageUploadHandler`）。

## Tiptap v3 已知地雷

- StarterKit 已內建 Underline / Link；Placeholder 改自 `@tiptap/extensions`。
- `setContent(content, { emitUpdate: false })` 是 options 物件簽章（非 boolean）。
- `@tiptap/extension-table`、`@tiptap/extension-text-style` 只有 named export。
- `NodeViewContent` 會多包一層 `<div data-node-view-content-vue>`；需要子節點當版面項目的容器要用 `display: contents` 攤平。

## 建置與發布

- **本地 dev 不需 build**：top-level `exports`/`main` 指向 `src/`；`publishConfig` 於 pack/publish 時切到 `dist/`。
- scripts：`build`（`vite build` + `vue-tsc --emitDeclarationOnly` + copy-assets）、`lint`（oxlint）、`format`（oxfmt）、`test`（vitest + happy-dom，測試放 `tests/`，不進 build）。
- **SFC 型別用 `vue-tsc`**（純 `tsc` 不檢 SFC 內部）。改完跑 `pnpm lint`、`pnpm test` 與 `pnpm exec vue-tsc -p tsconfig.build.json --noEmit` 確認。
- 修 bug 先寫重現的測試；行為改動（尤其匯入／匯出格式）要有來回轉換測試把關。
- **改到 UI 或瀏覽器行為時，在 playground 實機確認**（`pnpm dev`，Claude Code 用 `.claude/launch.json` 的 `playground` 預覽）。happy-dom 不排版、不正規化 CSS，sticky、bubble menu、對話框、剪貼簿、CSSOM 這類行為只有真實瀏覽器驗得到。範例文件 `playground/sample.ts` 涵蓋所有功能，新增節點或格式時一併補上；面板可檢查 v-model、Markdown、自帶樣式的匯出 HTML，以及 Markdown 來回是否無損。
- 發布流程見 [`PUBLISHING.md`](./PUBLISHING.md)。宿主專案要在發布前試用改動時，用 `pnpm link` 接本機套件，試完記得解除。
- README（`README.md` / `README.zh-TW.md`）內連結用**絕對 GitHub URL**（npm 會把相對連結解析到 npmjs.com → 404）。

## 待辦與文件（docs/）

### 待辦事項（docs/todo.md）

- 發現需要修改、但**不適合在當下 session 處理**的項目（超出範圍、需另行決策、風險較高），例如建議改善、文件錯誤、潛在缺陷，一律寫入 [docs/todo.md](docs/todo.md)，不要順手修改，並在回覆中告知使用者已記錄。
- 每項包含：發現日期與來源 session、問題、位置（檔案與段落）、建議做法；有暫時繞過方式時一併寫上。
- 寫入前先確認沒有重複項目。處理完成的項目從檔案移除，以 git 歷史封存。

### 文件放置

- 給使用者看的文件維持在根目錄：`README.md` / `README.zh-TW.md`、`CHANGELOG.md`、`PUBLISHING.md`。
- 開發用的內部文件放 `docs/`，不分子資料夾（例如 `todo.md`）。檔名用英文 kebab-case、不加日期，內文用中文。`docs/` 不在 `package.json` 的 `files` 內，不會隨 npm 發布。
- 被取代或已無參考價值的文件直接刪除，以 git 歷史封存。

## 修改本套件時的守則

- 按鈕（工具列、bubble menu、NodeView 控制鈕）的動作一律寫在 `@click`，`@mousedown.prevent` 只用來保住編輯器的選取：用鍵盤 Tab 到按鈕再按 Enter／空白鍵只會送出 `click`。`tests/keyboardAccess.test.ts` 會擋下把動作寫在 `@mousedown` 的寫法。
- 加功能前先問：Tiptap 原生有沒有？知名編輯器怎麼做？會不會帶入基礎設施依賴或情境假設？三者任一不過就重新設計。
- 新增 UI 文字 → 三語系 + `types.ts` 一起補。
- 改樣式 → 純 CSS，不用 CSS 框架、不混第三方 icon。
- 指南只改 `AGENTS.md`；`CLAUDE.md` 維持只有 `@AGENTS.md` 一行。
