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
