import { afterEach, describe, expect, it, vi } from 'vitest'

import { zhTW } from '../src/i18n'
import { createExportHtmlToolbarItem } from '../src/toolbar/defaultToolbarItems'
import type { ToolbarContext } from '../src/toolbar/types'
import { createEditor, para } from './helpers'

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

describe('匯出 HTML 按鈕', () => {
	it('複製到剪貼簿並提示', async () => {
		const writeText = vi.fn(async () => {})
		stubClipboard({ writeText })
		const editor = createEditor({ type: 'doc', content: [para('text')] })
		const ctx = createCtx()

		createExportHtmlToolbarItem(zhTW).command(editor, ctx)
		await flush()

		expect(writeText).toHaveBeenCalledWith('<p>text</p>')
		expect(ctx.alert).toHaveBeenCalledWith(zhTW.htmlCopied)
		expect(ctx.promptText).not.toHaveBeenCalled()
		editor.destroy()
	})

	it('無法使用剪貼簿時，以多行對話框顯示內容供手動複製', async () => {
		stubClipboard(undefined)
		const editor = createEditor({ type: 'doc', content: [para('text')] })
		const ctx = createCtx()

		createExportHtmlToolbarItem(zhTW).command(editor, ctx)
		await flush()

		expect(ctx.promptText).toHaveBeenCalledWith({ title: zhTW.htmlCopyManual, initialValue: '<p>text</p>' })
		editor.destroy()
	})

	it('寫入剪貼簿失敗時，以多行對話框顯示內容供手動複製', async () => {
		stubClipboard({ writeText: vi.fn(async () => Promise.reject(new Error('denied'))) })
		const editor = createEditor({ type: 'doc', content: [para('text')] })
		const ctx = createCtx()

		createExportHtmlToolbarItem(zhTW).command(editor, ctx)
		await flush()

		expect(ctx.promptText).toHaveBeenCalledWith({ title: zhTW.htmlCopyManual, initialValue: '<p>text</p>' })
		expect(ctx.alert).not.toHaveBeenCalled()
		editor.destroy()
	})
})
