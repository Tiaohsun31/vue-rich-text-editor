# 待辦事項

規則見 [AGENTS.md〈待辦與文件〉](../AGENTS.md#待辦與文件docs)。處理完成的項目直接刪除，以 git 歷史封存。

## 連結快捷鍵 Ctrl/⌘+K

- **發現**：2026-12-12，盤點「Tiptap 原生有、主流編輯器預設有」功能缺口的 session。
- **問題**：CKEditor、TinyMCE、Google Docs 都用 Ctrl/⌘+K 開連結對話框；Tiptap 的 Link 沒有任何快捷鍵（`@tiptap/extension-link` 原始碼無 `addKeyboardShortcuts`）。
- **位置**：`src/components/RichTextEditor.vue`（對話框服務在這裡 provide）、`src/toolbar/defaultToolbarItems.ts` 的 `link` 按鈕邏輯。
- **建議做法**：extension 拿不到 Vue provide 的對話框服務，改在元件層用 `editorProps.handleKeyDown` 攔 `Mod-k`，呼叫與工具列 link 鈕相同的流程（已有連結時解除、否則 `promptLinkWithFallback`）。把該流程抽成共用函式，避免工具列、TextBubbleMenu、快捷鍵三份邏輯。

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
