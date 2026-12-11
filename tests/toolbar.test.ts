import type { JSONContent } from '@tiptap/core'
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

describe('折疊區塊按鈕', () => {
	const item = () => createDefaultToolbarItems(zhTW).find((i) => 'name' in i && i.name === 'details') as ToolbarButton | undefined

	it('把目前段落包進折疊區塊的內容，游標移到標題', () => {
		const editor = createEditor({ type: 'doc', content: [para('body')] })
		editor.commands.setTextSelection(2)

		expect(item()?.label).toBe(zhTW.insertDetails)
		item()?.command(editor)

		const [details] = (editor.getJSON() as JSONContent).content ?? []
		expect(details.type).toBe('details')
		expect(details.content?.map((n) => n.type)).toEqual(['detailsSummary', 'detailsContent'])
		expect(details.content?.[1].content?.map((n) => [n.type, n.content?.[0]?.text])).toEqual([['paragraph', 'body']])
		expect(editor.state.selection.$from.parent.type.name).toBe('detailsSummary')
		expect(item()?.isActive?.(editor)).toBe(true)
		editor.destroy()
	})

	it('插入後自動展開，剛包進去的內容不會從畫面上消失', () => {
		const editor = createEditor({ type: 'doc', content: [para('body')] })
		editor.commands.setTextSelection(2)

		item()?.command(editor)

		const details = editor.view.dom.querySelector('[data-type="details"]')
		expect(details?.classList.contains('is-open')).toBe(true)
		expect(details?.querySelector('.rte-details__toggle')?.getAttribute('aria-label')).toBe(zhTW.detailsCollapse)
		// 展開不移動游標，仍在標題可直接輸入
		expect(editor.state.selection.$from.parent.type.name).toBe('detailsSummary')
		editor.destroy()
	})

	it('在折疊區塊內再按一次會解除', () => {
		const editor = createEditor({ type: 'doc', content: [para('body')] })
		editor.commands.setTextSelection(2)
		item()?.command(editor)
		editor.commands.insertContent('title')

		item()?.command(editor)

		const types = editor.getJSON().content?.map((n) => n.type)
		expect(types).not.toContain('details')
		expect(editor.getText()).toContain('title')
		expect(editor.getText()).toContain('body')
		editor.destroy()
	})
})
