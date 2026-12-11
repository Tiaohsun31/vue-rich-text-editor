import { Extension } from '@tiptap/core'
import { Details, DetailsSummary, DetailsContent } from '@tiptap/extension-details'
import Highlight from '@tiptap/extension-highlight'
import { Link } from '@tiptap/extension-link'
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
// v3 起 TextStyle 家族（Color / FontFamily / FontSize）整併於 extension-text-style
import { TextStyle, Color, FontFamily, FontSize } from '@tiptap/extension-text-style'
import { Placeholder } from '@tiptap/extensions'
import { TextSelection } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'

import { zhTW, type RteMessages } from '../i18n'
import { ResizableImage } from '../nodes/ResizableImage'
import { ResizableYoutube } from '../nodes/ResizableYoutube'

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		clearFormatting: {
			/**
			 * 清除格式：移除選取範圍的行內樣式（`clearable: false` 的 mark 如連結除外）並清掉區塊對齊；
			 * 不改區塊類型（標題、清單、引言維持原狀）。沒有選取文字時，之後輸入的文字不帶樣式。
			 */
			clearFormatting: () => ReturnType
		}
	}
}

export interface DefaultExtensionsOptions {
	/** 覆寫語系的 placeholder */
	placeholder?: string
	/** 節點上的介面文字（placeholder、折疊區塊展開鈕標籤）；預設 zh-TW。RichTextEditor 會傳入目前語系 */
	messages?: RteMessages
}

// Ctrl+Shift+Enter: 跳出目前的 blockquote 或 table，在後方插入新段落
const ExitBlock = Extension.create({
	name: 'exitBlock',
	addKeyboardShortcuts() {
		return {
			'Mod-Shift-Enter': () => {
				const { state, view } = this.editor
				const { $from } = state.selection
				const { blockquote, table } = state.schema.nodes

				const targets = [blockquote, table].filter(Boolean)

				for (let depth = $from.depth; depth >= 1; depth--) {
					if (targets.includes($from.node(depth).type)) {
						const after = $from.after(depth)
						if (after > state.doc.content.size) return false
						const tr = state.tr.insert(after, state.schema.nodes.paragraph.create())
						tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1)))
						view.dispatch(tr)
						return true
					}
				}

				return false
			},
		}
	},
})

/**
 * 清除格式（Mod-\，同 Google Docs）。對齊 CKEditor 5 RemoveFormat：清行內樣式與對齊、保留連結，
 * 不用 `clearNodes()`——標題、清單是文件結構而非格式。
 */
export const ClearFormatting = Extension.create({
	name: 'clearFormatting',
	addCommands() {
		return {
			clearFormatting:
				() =>
				({ tr, editor, commands, dispatch }) => {
					commands.unsetAllMarks()
					// 宿主以 resolveExtensions 自組、沒裝 TextAlign 時就沒有這個指令
					if ('unsetTextAlign' in commands) commands.unsetTextAlign()
					// 沒有選取文字時 unsetAllMarks 不動作；改清掉游標上的樣式，之後輸入的文字才不帶格式。
					// 放最後：任何 step 都會把 storedMarks 重設為 null
					if (tr.selection.empty && dispatch) {
						const { nonClearableMarks } = editor.extensionManager
						const marks = tr.storedMarks ?? tr.selection.$from.marks()
						tr.setStoredMarks(marks.filter((mark) => nonClearableMarks.includes(mark.type.name)))
					}
					return true
				},
		}
	},
	addKeyboardShortcuts() {
		return {
			'Mod-\\': () => this.editor.commands.clearFormatting(),
		}
	},
})

export function createDefaultExtensions(options: DefaultExtensionsOptions = {}) {
	const t = options.messages ?? zhTW
	return [
		StarterKit.configure({
			// v3 StarterKit 已內建 Underline / Link / HardBreak；Link 改在下方另行加入
			link: false,
		}),
		// clearable:false → 清除格式（unsetAllMarks）保留連結，對齊 CKEditor / Google Docs
		Link.extend({ clearable: false }).configure({
			openOnClick: false,
			autolink: true,
			// 沒有協定的網址預設補 https（mailto:/tel: 等已帶 scheme 者不受影響）
			defaultProtocol: 'https',
			// 預設同頁開啟、不強加 nofollow（對齊主流編輯器的中性預設）；
			// 「另開視窗」改由連結逐條在勾選時補 target=_blank + rel=noopener noreferrer
			HTMLAttributes: {
				target: null,
				rel: null,
			},
		}),
		ResizableImage.configure({
			inline: false,
			allowBase64: false,
		}),
		Table.configure({
			resizable: true,
		}),
		TableRow,
		TableCell,
		TableHeader,
		ResizableYoutube.configure({
			controls: true,
			nocookie: true,
			HTMLAttributes: { class: 'rte-youtube' },
		}),
		TextAlign.configure({
			types: ['heading', 'paragraph'],
		}),
		TextStyle,
		Color,
		FontFamily,
		FontSize,
		Highlight.configure({ multicolor: true }),
		// 折疊區塊：官方 Details（v3 起 MIT），輸出原生 <details>；persist:false → 不把展開狀態寫進文件
		Details.configure({
			persist: false,
			openClassName: 'is-open',
			HTMLAttributes: { class: 'rte-details' },
			renderToggleButton: ({ element, isOpen }) => {
				element.classList.add('rte-details__toggle')
				element.setAttribute('aria-label', isOpen ? t.detailsCollapse : t.detailsExpand)
				element.setAttribute('aria-expanded', isOpen ? 'true' : 'false')
			},
		}),
		DetailsSummary,
		DetailsContent,
		Placeholder.configure({
			placeholder: options.placeholder ?? t.placeholder,
		}),
		ExitBlock,
		ClearFormatting,
	]
}
