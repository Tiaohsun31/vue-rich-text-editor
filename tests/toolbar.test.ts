import { afterEach, describe, expect, it, vi } from 'vitest'

import { zhTW } from '../src/i18n'
import { createDefaultToolbarItems, createExportHtmlToolbarItem } from '../src/toolbar/defaultToolbarItems'
import type { ToolbarButton, ToolbarContext } from '../src/toolbar/types'
import { createEditor, para, text } from './helpers'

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

describe('文字顏色按鈕', () => {
	const colorItem = createDefaultToolbarItems(zhTW).find((item): item is ToolbarButton => 'name' in item && item.name === 'color')!

	/** 游標停在帶 color 的文字內，按下按鈕，回傳選擇器開啟時的值 */
	function openPickerOn(color: string | null) {
		const marks = color ? [{ type: 'textStyle', attrs: { color } }] : undefined
		const editor = createEditor({ type: 'doc', content: [para(text('ab', marks))] })
		editor.commands.setTextSelection(2)
		colorItem.command(editor)
		const input = document.querySelector<HTMLInputElement>('input[type=color]')
		const value = input?.value
		input?.remove()
		editor.destroy()
		return value
	}

	// 以 HTML 儲存再載入後，瀏覽器的 getHTML() 會把 #dc2626 輸出成 rgb()；
	// 舊版瀏覽器的 <input type="color"> 只接受 #rrggbb，其他值一律重設成黑色
	it.each([
		['rgb(220, 38, 38)', '#dc2626'],
		['rgba(220, 38, 38, 0.5)', '#dc2626'],
		['rgb(220 38 38 / 50%)', '#dc2626'],
		['#DC2626', '#dc2626'],
		['#abc', '#aabbcc'],
		['#dc262680', '#dc2626'],
	])('目前顏色 %s → 選擇器開在 %s', (color, expected) => {
		expect(openPickerOn(color)).toBe(expected)
	})

	it('沒有顏色時開在黑色', () => {
		expect(openPickerOn(null)).toBe('#000000')
	})
})
