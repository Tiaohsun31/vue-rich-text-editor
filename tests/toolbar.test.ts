import type { JSONContent } from '@tiptap/core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { zhTW } from '../src/i18n'
import { createDefaultToolbarItems, createExportHtmlToolbarItem } from '../src/toolbar/defaultToolbarItems'
import type { ToolbarButton, ToolbarColorPicker, ToolbarContext, ToolbarDropdown } from '../src/toolbar/types'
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

describe('清單縮排按鈕', () => {
	const find = (name: string) => createDefaultToolbarItems(zhTW).find((i) => 'name' in i && i.name === name) as ToolbarButton
	const item = (value: string): JSONContent => ({ type: 'listItem', content: [para(value)] })
	const list = (type: string, ...items: JSONContent[]): JSONContent => ({ type: 'doc', content: [{ type, content: items }] })
	/** 游標放進第 n 個（從 0 起）文字為 value 的段落 */
	function cursorIn(editor: ReturnType<typeof createEditor>, value: string) {
		let pos = -1
		editor.state.doc.descendants((node, p) => {
			if (pos < 0 && node.isTextblock && node.textContent === value) pos = p + 1
		})
		editor.commands.setTextSelection(pos)
	}
	const depthOf = (editor: ReturnType<typeof createEditor>) => {
		const { $from } = editor.state.selection
		let lists = 0
		for (let d = $from.depth; d > 0; d--) if (['bulletList', 'orderedList'].includes($from.node(d).type.name)) lists++
		return lists
	}

	it('預設工具列有減少縮排、增加縮排，排在編號清單之後', () => {
		const names = createDefaultToolbarItems(zhTW).map((i) => ('name' in i ? i.name : '|'))
		const at = names.indexOf('orderedList')
		expect(names.slice(at + 1, at + 3)).toEqual(['outdent', 'indent'])
		expect(find('outdent').label).toBe(zhTW.outdent)
		expect(find('indent').label).toBe(zhTW.indent)
	})

	it('不在清單內：兩顆都停用', () => {
		const editor = createEditor({ type: 'doc', content: [para('text')] })
		editor.commands.setTextSelection(2)

		expect(find('indent').isDisabled?.(editor)).toBe(true)
		expect(find('outdent').isDisabled?.(editor)).toBe(true)
		editor.destroy()
	})

	it('第一個項目不能再縮排（沒有上一項可以掛）', () => {
		const editor = createEditor(list('bulletList', item('a'), item('b')))
		cursorIn(editor, 'a')

		expect(find('indent').isDisabled?.(editor)).toBe(true)
		editor.destroy()
	})

	it.each(['bulletList', 'orderedList'])('%s：增加縮排變成上一項的子清單，減少縮排移回原層', (type) => {
		const editor = createEditor(list(type, item('a'), item('b')))
		cursorIn(editor, 'b')

		expect(find('indent').isDisabled?.(editor)).toBe(false)
		find('indent').command(editor)
		expect(depthOf(editor)).toBe(2)

		find('outdent').command(editor)
		expect(depthOf(editor)).toBe(1)
		expect(editor.state.selection.$from.parent.textContent).toBe('b')
		editor.destroy()
	})

	it('最外層再減少縮排：移出清單變回段落（同 CKEditor / Google Docs）', () => {
		const editor = createEditor(list('bulletList', item('a'), item('b')))
		cursorIn(editor, 'b')

		expect(find('outdent').isDisabled?.(editor)).toBe(false)
		find('outdent').command(editor)

		expect(depthOf(editor)).toBe(0)
		expect(editor.state.selection.$from.parent.type.name).toBe('paragraph')
		editor.destroy()
	})
})

describe('程式碼區塊按鈕', () => {
	const find = () => createDefaultToolbarItems(zhTW).find((i) => 'name' in i && i.name === 'codeBlock') as ToolbarButton

	it('排在引用之後', () => {
		const names = createDefaultToolbarItems(zhTW).map((i) => ('name' in i ? i.name : '|'))
		expect(names[names.indexOf('blockquote') + 1]).toBe('codeBlock')
		expect(find().label).toBe(zhTW.codeBlock)
	})

	it('把目前段落轉成程式碼區塊，再按一次轉回段落', () => {
		const editor = createEditor({ type: 'doc', content: [para('const a = 1')] })
		editor.commands.setTextSelection(2)

		find().command(editor)
		expect(editor.state.selection.$from.parent.type.name).toBe('codeBlock')
		expect(find().isActive?.(editor)).toBe(true)

		find().command(editor)
		expect(editor.state.selection.$from.parent.type.name).toBe('paragraph')
		expect(editor.state.selection.$from.parent.textContent).toBe('const a = 1')
		editor.destroy()
	})
})

describe('字型選單', () => {
	const fontFamily = () => createDefaultToolbarItems(zhTW).find((i) => 'name' in i && i.name === 'fontFamily') as ToolbarDropdown

	it('只列通用西文字型，不帶 CJK 字型', () => {
		const values = fontFamily().options.map((o) => o.value)
		expect(values).not.toContain('"Microsoft JhengHei", sans-serif')
		expect(values.some((v) => /Noto|JhengHei|PingFang|微軟/.test(v))).toBe(false)
	})

	it('舊文件用過的字型 value 不變，仍能顯示為選取', () => {
		const values = fontFamily().options.map((o) => o.value)
		expect(values).toEqual(
			expect.arrayContaining(['Arial, sans-serif', 'Georgia, serif', '"Times New Roman", serif', '"Courier New", monospace']),
		)
	})
})

describe('螢光筆色盤', () => {
	const highlight = () => createDefaultToolbarItems(zhTW).find((i) => 'name' in i && i.name === 'highlight') as ToolbarColorPicker
	const marks = (editor: ReturnType<typeof createEditor>) => editor.getJSON().content?.[0]?.content?.[0]?.marks

	it('是色盤項目，第一個顏色是原本的預設黃色，顏色名稱走 i18n', () => {
		const item = highlight()
		expect(item.type).toBe('colorPicker')
		expect(item.colors[0]).toEqual({ label: zhTW.colorYellow, value: '#fef08a' })
		expect(item.colors.length).toBeGreaterThanOrEqual(4)
		expect(item.clearLabel).toBe(zhTW.removeHighlight)
	})

	it('選色套用該色螢光、getValue 回傳目前顏色；空字串移除', () => {
		const editor = createEditor({ type: 'doc', content: [para('hello')] })
		editor.commands.setTextSelection({ from: 1, to: 6 })
		const item = highlight()
		const green = item.colors[1].value

		item.command(editor, green)
		expect(marks(editor)).toEqual([{ type: 'highlight', attrs: { color: green } }])
		expect(item.getValue(editor)).toBe(green)
		expect(item.isActive?.(editor)).toBe(true)

		item.command(editor, '')
		expect(marks(editor)).toBeUndefined()
		expect(item.getValue(editor)).toBe('')
		editor.destroy()
	})
})
