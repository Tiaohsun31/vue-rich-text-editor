# 待辦事項

規則見 [CLAUDE.md〈待辦與文件〉](../CLAUDE.md#待辦與文件docs)。處理完成的項目直接刪除，以 git 歷史封存。

## CLAUDE.md 列為公開 API 的 `promptLinkWithFallback` 實際上沒有匯出

- **發現**：2026-12-03，Markdown 匯入／匯出 session
- **問題**：CLAUDE.md〈公開 API〉的 Dialog 列了 `promptLinkWithFallback`，但 `src/index.ts` 只匯出 `promptWithFallback`、`promptTextWithFallback`、`alertWithFallback`。它的型別 `LinkPromptFn`、`RteLinkPromptOptions`、`RteLinkPromptResult` 也沒匯出，但 `ToolbarContext.promptLink` 用到了 `LinkPromptFn`。宿主想自製連結按鈕、沿用「另開視窗」對話框時無從取用。
- **位置**：`CLAUDE.md`〈公開 API〉Dialog 那行；`src/index.ts` 的 Dialog 匯出區塊；定義在 `src/dialog/dialog.ts`。
- **建議做法**：補匯出 `promptLinkWithFallback` 和上述三個型別，讓文件與程式一致。它是連結行為的統一入口（見 CLAUDE.md〈連結行為〉），宿主自製按鈕也應走同一條路。只是加匯出，不影響既有使用者。若決定不公開，就改 CLAUDE.md，並說明宿主應改用 `ctx.promptLink`。

## pre-commit hook 讀取工作區的 CLAUDE.md，而不是已 stage 的版本

- **發現**：2026-12-03，Markdown 匯入／匯出 session（拆 commit 時踩到）
- **問題**：`.githooks/pre-commit` 用 `cat "$ROOT/$claude"` 讀工作區檔案，再把產生的 `AGENTS.md` 加進 commit。CLAUDE.md 有修改但沒 stage 時，若 commit 其他檔案，尚未 commit 的 CLAUDE.md 內容仍會以 AGENTS.md 的形式混進這個 commit，兩檔在歷史中不同步。
- **位置**：`.githooks/pre-commit` 第 1 段（CLAUDE.md → AGENTS.md）。
- **建議做法**：改讀 index 中的版本（例如 `git show ":$claude"`），CLAUDE.md 未進 index 時略過。這份 hook 與 focusline-workspace 共用同一套寫法，修正時一併同步。
- **暫時繞過**：拆 commit 時，先把 CLAUDE.md 還原成已 commit 的版本，等 CLAUDE.md 要 commit 時再放回來。

## 「匯出 HTML」在沒有剪貼簿 API 時毫無反應

- **發現**：2026-12-03，Markdown 匯入／匯出 session（對照 Markdown 匯出按鈕時發現）
- **問題**：`navigator.clipboard?.writeText(html).then(...)` 在 `navigator.clipboard` 不存在時（非 HTTPS 的 http 網址、部分內嵌 WebView），整個運算式短路成 `undefined`，既不提示也不顯示供手動複製的對話框，使用者按了沒反應。
- **位置**：`src/toolbar/defaultToolbarItems.ts` 的 `createExportHtmlToolbarItem`。
- **建議做法**：比照 `src/extensions/markdown/toolbar.ts` 的 `createExportMarkdownToolbarItem`：沒有剪貼簿時直接開手動複製對話框；HTML 有多行，改用 `promptTextWithFallback`（多行）取代單行的 `promptWithFallback`。補一個沒有剪貼簿時的測試。

## 宿主無法取得 editor 實例，`LightboxBubbleMenu` 無處掛載

- **發現**：2026-12-03，playground session（建 playground 時發現）
- **問題**：`RichTextEditor` 沒有 `defineExpose` editor，也沒有 slot。套件匯出的 `LightboxBubbleMenu` 需要 `editor` prop，但透過 `RichTextEditor` 使用的宿主拿不到 editor，也無法把 menu 放進編輯器內的 provide 範圍（拿不到對話框服務與 i18n，會退回 `window.prompt` 和 zh-TW）。宿主要呼叫 `getMarkdown()` 之類的 editor API 也一樣無從取用。
- **位置**：`src/components/RichTextEditor.vue`；`src/extensions/lightbox/LightboxBubbleMenu.vue`。
- **建議做法**：`defineExpose({ editor })`，並加一個在 provide 範圍內的 slot（例如 `#menus="{ editor }"`）給選用 extension 的 bubble menu 使用；`LightboxBubbleMenu` 的用法補進 README。
- **暫時繞過**：playground 用一個只負責在 `onCreate` 取得 `this.editor` 的小 extension（見 `playground/App.vue` 的 `EditorCapture`），再把 `LightboxBubbleMenu` 掛在元件外。

## HTML 儲存後顏色變成 rgb()，文字顏色選擇器開在黑色

- **發現**：2026-12-03，playground session（Markdown 來回檢查在真實瀏覽器出現差異時追到）
- **問題**：ProseMirror 經 CSSOM 設定 `style`，瀏覽器的 `getHTML()` 會把 `#dc2626` 輸出成 `rgb(220, 38, 38)`。以預設 `outputFormat: 'html'` 儲存再載入後，textStyle 的 `color` 屬性變成 rgb 字串；工具列「文字顏色」把它塞進 `<input type="color">`，不合法的值會被瀏覽器忽略，選擇器因此開在黑色而不是目前顏色。字型名稱也可能被加上引號，導致字型下拉選不到目前值。Markdown 匯出已改走 `htmlString.ts` 不受影響。
- **位置**：`src/toolbar/defaultToolbarItems.ts`「文字顏色」（`input.value = …color`）與「字型」下拉的 `getValue`。
- **建議做法**：工具列讀取時正規化（rgb/rgba → hex；字型去引號後比對）。根本解法需另行決策：Color 等 extension 的 `parseHTML` 在匯入時把 rgb 轉回 hex，讓文件屬性維持 hex。
