import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createExportMarkdownToolbarItem, createImportMarkdownToolbarItem, markdownToInsertable } from '../../src/extensions/markdown'
import { en, zhTW } from '../../src/i18n'
import { createDefaultExtensions } from '../../src/presets/createDefaultExtensions'
import type { ToolbarContext } from '../../src/toolbar/types'
import { createEditor, para } from '../helpers'

function createCtx(overrides: Partial<ToolbarContext> = {}): ToolbarContext {
	return {
		t: zhTW,
		prompt: vi.fn(async () => null),
		promptLink: vi.fn(async () => null),
		promptText: vi.fn(async () => null),
		alert: vi.fn(async () => {}),
		...overrides,
	}
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/** 只替換 navigator.clipboard（整個替換 navigator 會讓 Tiptap 的平台偵測失效） */
function stubClipboard(clipboard: unknown) {
	Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
}

afterEach(() => {
	stubClipboard(undefined)
	vi.restoreAllMocks()
})

describe('匯出 Markdown 按鈕', () => {
	it('複製到剪貼簿並提示', async () => {
		const writeText = vi.fn(async () => {})
		stubClipboard({ writeText })
		const editor = createEditor({ type: 'doc', content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Hi' }] }] })
		const ctx = createCtx()

		createExportMarkdownToolbarItem(zhTW).command(editor, ctx)
		await flush()

		expect(writeText).toHaveBeenCalledWith('## Hi')
		expect(ctx.alert).toHaveBeenCalledWith(zhTW.markdownCopied)
		editor.destroy()
	})

	it('無法使用剪貼簿時，以多行對話框顯示內容供手動複製', async () => {
		stubClipboard(undefined)
		const editor = createEditor({ type: 'doc', content: [para('text')] })
		const ctx = createCtx()

		createExportMarkdownToolbarItem(zhTW).command(editor, ctx)
		await flush()

		expect(ctx.promptText).toHaveBeenCalledWith({ title: zhTW.markdownCopyManual, initialValue: 'text' })
		editor.destroy()
	})

	it('文案依語系', () => {
		expect(createExportMarkdownToolbarItem(en).label).toBe(en.exportMarkdown)
		expect(createImportMarkdownToolbarItem(en).label).toBe(en.importMarkdown)
	})
})

describe('匯入 Markdown 按鈕', () => {
	it('開啟可選檔案的多行對話框，並把結果插入游標位置', async () => {
		const editor = createEditor({ type: 'doc', content: [para('AB')] })
		editor.commands.setTextSelection(2)
		const ctx = createCtx({ promptText: vi.fn(async () => '**x**') })

		createImportMarkdownToolbarItem(zhTW).command(editor, ctx)
		await flush()

		expect(ctx.promptText).toHaveBeenCalledWith(
			expect.objectContaining({ title: zhTW.importMarkdown, fileAccept: expect.stringContaining('.md'), fileButtonLabel: zhTW.chooseFile }),
		)
		expect(editor.getHTML()).toBe('<p>A<strong>x</strong>B</p>')
		editor.destroy()
	})

	it('多區塊內容以區塊插入游標所在段落之後', async () => {
		const editor = createEditor({ type: 'doc', content: [para('before'), para('after')] })
		editor.commands.setTextSelection(7)
		createImportMarkdownToolbarItem(zhTW).command(editor, createCtx({ promptText: vi.fn(async () => '## added\n\nbody') }))
		await flush()
		expect(editor.getText({ blockSeparator: '|' })).toBe('before|added|body|after')
		editor.destroy()
	})

	it('取消或空白輸入時不變更內容', async () => {
		const editor = createEditor({ type: 'doc', content: [para('keep')] })
		for (const value of [null, '   ']) {
			createImportMarkdownToolbarItem(zhTW).command(editor, createCtx({ promptText: vi.fn(async () => value) }))
			await flush()
		}
		expect(editor.getHTML()).toBe('<p>keep</p>')
		editor.destroy()
	})
})

it('編輯器未掛 MarkdownExtension 時，按鈕只警告、不拋錯', () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
	const editor = new Editor({ extensions: createDefaultExtensions() })
	const ctx = createCtx()
	expect(() => createExportMarkdownToolbarItem().command(editor, ctx)).not.toThrow()
	expect(() => createImportMarkdownToolbarItem().command(editor, ctx)).not.toThrow()
	expect(warn).toHaveBeenCalledTimes(2)
	expect(ctx.promptText).not.toHaveBeenCalled()
	editor.destroy()
})

it('markdownToInsertable：單一段落回傳行內內容，多區塊回傳區塊', () => {
	const editor = createEditor()
	expect(markdownToInsertable(editor, '**x** y').map((n) => n.type)).toEqual(['text', 'text'])
	expect(markdownToInsertable(editor, '# a\n\nb').map((n) => n.type)).toEqual(['heading', 'paragraph'])
	expect(markdownToInsertable(editor, '- a').map((n) => n.type)).toEqual(['bulletList'])
	editor.destroy()
})
