import { Editor } from '@tiptap/core'
import { describe, expect, it, vi } from 'vitest'

import { markToTags, nodeToHTMLString } from '../../src/extensions/markdown/htmlString'
import { createDefaultExtensions } from '../../src/presets/createDefaultExtensions'
import { createEditor, para, text } from '../helpers'

describe('nodeToHTMLString：不經 DOM 的 HTML 字串化', () => {
	const editor = new Editor({ extensions: createDefaultExtensions() })
	const node = (json: Parameters<typeof editor.schema.nodeFromJSON>[0]) => editor.schema.nodeFromJSON(json)

	it('屬性值原樣輸出（hex 顏色不被正規化成 rgb）', () => {
		const html = nodeToHTMLString(node(para(text('red', [{ type: 'textStyle', attrs: { color: '#dc2626' } }]))))
		expect(html).toBe('<p><span style="color: #dc2626">red</span></p>')
	})

	it('跳脫文字與屬性中的特殊字元', () => {
		expect(nodeToHTMLString(node(para('a < b & "c"')))).toBe('<p>a &lt; b &amp; "c"</p>')
		const { open } = markToTags(editor.schema.marks.link!.create({ href: 'https://x.test/?a=1&b="2"' }))
		expect(open).toContain('href="https://x.test/?a=1&amp;b=&quot;2&quot;"')
	})

	it('void 元素不輸出結束標籤；巢狀 mark 依序包覆', () => {
		expect(nodeToHTMLString(node(para('a', { type: 'hardBreak' }, 'b')))).toBe('<p>a<br>b</p>')
		const html = nodeToHTMLString(node(para(text('x', [{ type: 'bold' }, { type: 'italic' }]))))
		expect(html).toBe('<p><strong><em>x</em></strong></p>')
	})

	it('hole 在深層的 spec（Table：colgroup + tbody）', () => {
		const html = nodeToHTMLString(
			node({ type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', attrs: { colspan: 2 }, content: [para('m')] }] }] }),
		)
		expect(html).toMatch(/^<table[^>]*><colgroup>.*<\/colgroup><tbody><tr><td colspan="2"><p>m<\/p><\/td><\/tr><\/tbody><\/table>$/)
	})
})

it('匯出 Markdown 不建立 DOM 節點（SSR 可用，也不受 CSSOM 正規化影響）', () => {
	const editor = createEditor({
		type: 'doc',
		content: [{ ...para(text('c', [{ type: 'textStyle', attrs: { color: '#dc2626' } }])), attrs: { textAlign: 'center' } }],
	})
	const createElement = vi.spyOn(document, 'createElement')
	const markdown = editor.getMarkdown()
	expect(createElement).not.toHaveBeenCalled()
	expect(markdown).toBe('<p style="text-align: center"><span style="color: #dc2626">c</span></p>')
	createElement.mockRestore()
	editor.destroy()
})
