# 待辦事項

規則見 [AGENTS.md〈待辦與文件〉](../AGENTS.md#待辦與文件docs)。處理完成的項目直接刪除，以 git 歷史封存。

## 對話框輸入沒有協定的網址（example.com）會變成相對連結

- **發現**：2026-12-12，新增 Ctrl/⌘+K 連結快捷鍵的 session（playground 實機確認時）。
- **問題**：在連結對話框輸入 `example.com`，寫入的是 `href="example.com"`，前台會被當成相對路徑而失效。`createDefaultExtensions` 雖設了 `defaultProtocol: 'https'`，但 Tiptap 只在 autolink／貼上時套用，`setLink()` 不會補。工具列、bubble menu、快捷鍵四個入口都受影響（改動前工具列就是如此）。
- **位置**：`src/dialog/link.ts` 的 `linkAttributes`。
- **建議做法**：寫入前若網址沒有協定、也不是 `/`、`#`、`?` 開頭的站內路徑，就補上 `https://`，同 CKEditor `link.defaultProtocol` 的行為；`mailto:`、`tel:` 等已帶 scheme 的不動。加上來回測試。

## 清單縮排／減少縮排按鈕

- **發現**：2026-12-12，同上盤點。
- **問題**：CKEditor、TinyMCE、Google Docs 的預設工具列都有縮排鈕；本套件只能靠 Tab／Shift+Tab（Tiptap ListItem 內建），一般使用者找不到。
- **位置**：`src/toolbar/defaultToolbarItems.ts`（清單按鈕群組）、`src/icons/index.ts`、i18n 三語系。
- **建議做法**：兩顆按鈕呼叫 `sinkListItem('listItem')`／`liftListItem('listItem')`，以 `editor.can()` 決定 `isDisabled`。Tiptap 沒有段落縮排，按鈕只作用於清單（同 CKEditor 無 Indent block 外掛時的行為）。

## 程式碼區塊與行內程式碼沒有按鈕

- **發現**：2026-12-12，同上盤點。
- **問題**：StarterKit 已含 Code / CodeBlock，README 也列為支援功能，但介面沒有入口，只能用 Markdown 語法（```、反引號）或 ⌘E／⌘⌥C。CKEditor 有 code／codeBlock 按鈕。
- **位置**：`src/toolbar/defaultToolbarItems.ts`、`src/menus/TextBubbleMenu.vue`、`src/icons/index.ts`、i18n 三語系。
- **建議做法**：行內程式碼放進 TextBubbleMenu（`toggleCode`），程式碼區塊放工具列（`toggleCodeBlock`）。工具列已經很長，放之前先評估分組。

## 次要缺口（先列出，需另行決策）

- **發現**：2026-12-12，同上盤點。
- **上標／下標、待辦清單、字數統計**：官方都有 extension（`@tiptap/extension-subscript`／`superscript`、`TaskList`／`TaskItem`、`CharacterCount`），但 CKEditor／TinyMCE 都不是預設開啟，較適合做成 optional extension。
- **螢光筆固定黃色**：`createDefaultExtensions.ts` 已開 `Highlight.configure({ multicolor: true })`，但工具列 `highlight` 鈕寫死 `#fef08a`，不能選色。
- **字型選單帶中文語系假設**：`defaultToolbarItems.ts` 的 fontFamily 選項含「微軟正黑體」，且「Sans Serif」實際是 `"Noto Sans TC"`。CKEditor 預設只列通用西文字型；可考慮預設只留通用字型，讓宿主自行加 CJK 字型。
