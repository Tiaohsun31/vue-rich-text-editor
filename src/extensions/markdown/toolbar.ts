import type { Editor, JSONContent } from '@tiptap/core'

import { alertWithFallback, promptTextWithFallback } from '../../dialog/dialog'
import type { RteMessages } from '../../i18n'
import { zhTW } from '../../i18n'
import { MarkdownExportIcon, MarkdownImportIcon } from '../../icons'
import type { ToolbarButton, ToolbarContext } from '../../toolbar/types'

const MARKDOWN_FILE_ACCEPT = '.md,.markdown,text/markdown,text/plain'

function hasMarkdown(editor: Editor): boolean {
	if (editor.markdown) return true
	console.warn('[rte][markdown]: 編輯器未掛 MarkdownExtension（@tiaohsun/vue-rich-text-editor/extensions/markdown），Markdown 按鈕無作用。')
	return false
}

/**
 * Markdown → 可插入的內容。解析結果一律是區塊；只有單一段落時改插入其行內內容，
 * 讓「**重點**」這類短片段併入目前段落（同一般貼上），而不是把段落切成三段。
 */
export function markdownToInsertable(editor: Editor, markdown: string): JSONContent[] {
	const blocks = editor.markdown?.parse(markdown).content ?? []
	const [only] = blocks
	return blocks.length === 1 && only?.type === 'paragraph' ? (only.content ?? []) : blocks
}

/** 「匯出 Markdown」按鈕工廠：複製 getMarkdown() 結果到剪貼簿；無法寫入剪貼簿時改以多行對話框顯示供手動複製。 */
export function createExportMarkdownToolbarItem(t: RteMessages = zhTW): ToolbarButton {
	return {
		name: 'exportMarkdown',
		icon: MarkdownExportIcon,
		label: t.exportMarkdown,
		command: (editor: Editor, ctx?: ToolbarContext) => {
			if (!hasMarkdown(editor)) return
			const markdown = editor.getMarkdown()
			const showManual = () => void promptTextWithFallback(ctx, { title: t.markdownCopyManual, initialValue: markdown })
			if (!navigator.clipboard) {
				showManual()
				return
			}
			navigator.clipboard.writeText(markdown).then(() => alertWithFallback(ctx, t.markdownCopied), showManual)
		},
	}
}

/**
 * 「匯入 Markdown」按鈕工廠：貼上 Markdown 或選擇 .md 檔，**插入到游標位置**（有選取範圍時取代選取）。
 * 不取代整份文件，可用復原（Ctrl+Z）撤銷。
 */
export function createImportMarkdownToolbarItem(t: RteMessages = zhTW): ToolbarButton {
	return {
		name: 'importMarkdown',
		icon: MarkdownImportIcon,
		label: t.importMarkdown,
		command: (editor: Editor, ctx?: ToolbarContext) => {
			if (!hasMarkdown(editor)) return
			void promptTextWithFallback(ctx, {
				title: t.importMarkdown,
				placeholder: t.importMarkdownPlaceholder,
				fileAccept: MARKDOWN_FILE_ACCEPT,
				fileButtonLabel: t.chooseFile,
			}).then((markdown) => {
				if (!markdown?.trim()) return
				try {
					editor.chain().focus().insertContent(markdownToInsertable(editor, markdown)).run()
				} catch (error) {
					console.error('[rte][markdown]: 匯入失敗', error)
					alertWithFallback(ctx, t.importMarkdownFailed)
				}
			})
		},
	}
}
