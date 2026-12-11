# 待辦事項

規則見 [AGENTS.md〈待辦與文件〉](../AGENTS.md#待辦與文件docs)。處理完成的項目直接刪除，以 git 歷史封存。

## 工具列按鈕無法用鍵盤操作

- **發現**：2026-12-12，做螢光筆色盤時。
- **問題**：`EditorToolbar.vue` 的一般按鈕把動作綁在 `@mousedown.prevent`，用 Tab 移到按鈕再按 Enter／空白鍵只會觸發 `click`，什麼都不會發生。
- **位置**：`src/components/EditorToolbar.vue` 的 `<button v-else …>`；`TextBubbleMenu` 等 bubble menu 也是同樣寫法。
- **建議做法**：同 `ToolbarColorPicker.vue`——`@mousedown.prevent` 只用來保住選取，動作改放 `@click`。要一併確認對話框類按鈕（連結、圖片）在 click 時選取仍在，並補鍵盤操作的測試。
