# 待辦事項

規則見 [AGENTS.md〈待辦與文件〉](../AGENTS.md#待辦與文件docs)。處理完成的項目直接刪除，以 git 歷史封存。

## 次要缺口（先列出，需另行決策）

- **發現**：2026-12-12，同上盤點。
- **上標／下標、待辦清單、字數統計**：官方都有 extension（`@tiptap/extension-subscript`／`superscript`、`TaskList`／`TaskItem`、`CharacterCount`），但 CKEditor／TinyMCE 都不是預設開啟，較適合做成 optional extension。
- **螢光筆固定黃色**：`createDefaultExtensions.ts` 已開 `Highlight.configure({ multicolor: true })`，但工具列 `highlight` 鈕寫死 `#fef08a`，不能選色。
