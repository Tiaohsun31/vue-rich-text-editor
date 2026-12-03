import { Markdown, MarkdownManager, assumeContentType } from '@tiptap/markdown'
import { Marked } from 'marked'
import type { marked } from 'marked'

import { prepareMarkdownExtensions } from './overrides'

/**
 * Markdown 匯入／匯出：官方 `@tiptap/markdown` + 本套件的補強規則。
 *
 * **定位是匯入／匯出（交換格式），不是儲存格式也不是編輯模式**——Markdown 表達不了顏色、字級、
 * 對齊等，若進入 v-model / 自動儲存流程會無聲遺失資料。儲存請維持 Tiptap JSON（或 HTML）。
 *
 * 提供的能力與官方相同：`editor.getMarkdown()`、`editor.markdown`（MarkdownManager）、
 * `setContent` / `insertContent` / `insertContentAt` 的 `{ contentType: 'markdown' }`。
 *
 * 與直接使用官方 `Markdown` 的差異：
 * - 匯出不刪內容：Markdown 表達不了的部分改輸出 HTML、匯入時還原（見 `prepareMarkdownExtensions`）
 * - 每個編輯器各用一個 marked 實例：官方預設共用全域 `marked`，每建一個編輯器就再註冊一次
 *   tokenizer，SPA 裡反覆建立編輯器會不斷累積
 */
export const MarkdownExtension = Markdown.extend({
	// 取代官方的 onBeforeCreate：差別只在建立 MarkdownManager 時多帶覆寫規則與獨立 marked 實例，
	// 其餘（掛 editor.markdown / getMarkdown、初始內容 contentType）照官方行為。
	onBeforeCreate() {
		if (this.editor.markdown) {
			console.error('[rte][markdown]: editor.markdown 已存在，請勿同時掛官方 Markdown 與本套件的 MarkdownExtension。')
			return
		}

		const baseExtensions = this.editor.extensionManager.baseExtensions
		const manager = new MarkdownManager({
			indentation: this.options.indentation,
			// 官方型別只收全域 marked（typeof marked），但實際只用到 Lexer / defaults / use / setOptions，
			// Marked 實例都有；這裡用獨立實例取代全域單例
			marked: this.options.marked ?? (new Marked() as unknown as typeof marked),
			markedOptions: this.options.markedOptions,
			extensions: prepareMarkdownExtensions(this.editor.schema, baseExtensions),
		})

		this.storage.manager = manager
		this.editor.markdown = manager
		this.editor.getMarkdown = () => manager.serialize(this.editor.getJSON())

		const { content, contentType } = this.editor.options
		if (!contentType || assumeContentType(content, contentType) !== 'markdown') return
		if (typeof content !== 'string') {
			throw new Error('[rte][markdown]: contentType 為 "markdown" 時，初始 content 必須是 Markdown 字串。')
		}
		const json = manager.parse(content)
		if (json.content?.length) this.editor.options.content = json
	},
})
