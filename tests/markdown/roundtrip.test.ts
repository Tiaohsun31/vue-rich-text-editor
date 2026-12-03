import { Mark, Node, mergeAttributes } from '@tiptap/core'
import type { JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'

import { FlexColumnsExtension } from '../../src/extensions/flex-columns'
import { GridExtension } from '../../src/extensions/grid'
import { LightboxExtension } from '../../src/extensions/lightbox'
import { para, roundTrip, text } from '../helpers'

const doc = (...content: JSONContent[]): JSONContent => ({ type: 'doc', content })
const cell = (type: 'tableCell' | 'tableHeader', content: JSONContent[], attrs?: Record<string, unknown>): JSONContent => ({
	type,
	content,
	...(attrs ? { attrs } : {}),
})
const row = (...cells: JSONContent[]): JSONContent => ({ type: 'tableRow', content: cells })

/** 斷言：來回轉換後文件不變，並回傳中間的 Markdown 供檢查格式 */
function expectLossless(input: JSONContent, extra: Parameters<typeof roundTrip>[1] = []): string {
	const { markdown, before, after } = roundTrip(input, extra)
	expect(after).toEqual(before)
	return markdown
}

describe('標準 Markdown 能表達的內容：輸出純 Markdown，來回不變', () => {
	it('標題、段落與行內格式', () => {
		const md = expectLossless(
			doc(
				{ type: 'heading', attrs: { level: 2 }, content: [text('Title')] },
				para(
					text('bold', [{ type: 'bold' }]),
					' ',
					text('italic', [{ type: 'italic' }]),
					' ',
					text('strike', [{ type: 'strike' }]),
					' ',
					text('code', [{ type: 'code' }]),
				),
				para(text('link', [{ type: 'link', attrs: { href: 'https://example.com' } }]), ' ', text('u', [{ type: 'underline' }])),
			),
		)
		expect(md).toContain('## Title')
		expect(md).toContain('**bold** *italic* ~~strike~~ `code`')
		expect(md).toContain('[link](https://example.com)')
		expect(md).not.toContain('style=')
	})

	it('清單、引用、程式碼區塊、水平線、換行', () => {
		const md = expectLossless(
			doc(
				{
					type: 'bulletList',
					content: [
						{ type: 'listItem', content: [para('one')] },
						{ type: 'listItem', content: [para('two')] },
					],
				},
				{ type: 'orderedList', attrs: { start: 1 }, content: [{ type: 'listItem', content: [para('first')] }] },
				{ type: 'blockquote', content: [para('quote')] },
				{ type: 'codeBlock', attrs: { language: 'ts' }, content: [text('const a = 1')] },
				{ type: 'horizontalRule' },
				para('line1', { type: 'hardBreak' }, 'line2'),
			),
		)
		expect(md).toContain('- one')
		expect(md).toContain('1. first')
		expect(md).toContain('> quote')
		expect(md).toContain('```ts')
	})

	it('Markdown 特殊字元以字面文字保留', () => {
		expectLossless(doc(para('a * b _ c [d] <e> `f`')))
	})

	it('沒有寬度與對齊的圖片輸出 ![alt](src)', () => {
		const md = expectLossless(doc({ type: 'image', attrs: { src: 'https://x.test/a.png', alt: 'A' } }))
		expect(md.trim()).toBe('![A](https://x.test/a.png)')
	})

	it('簡單表格輸出 GFM 表格', () => {
		const md = expectLossless(
			doc({
				type: 'table',
				content: [
					row(cell('tableHeader', [para('H1')]), cell('tableHeader', [para('H2')])),
					row(cell('tableCell', [para('a')]), cell('tableCell', [para('b')])),
				],
			}),
		)
		expect(md).toContain('| H1')
		expect(md).not.toContain('<table')
	})

	it('不帶顏色的螢光標記輸出 ==text==', () => {
		const md = expectLossless(doc(para(text('hl', [{ type: 'highlight' }]))))
		expect(md.trim()).toBe('==hl==')
	})
})

describe('Markdown 表達不了的格式：改輸出 HTML，來回不遺失', () => {
	it('文字顏色／字級／字型（textStyle）', () => {
		const md = expectLossless(
			doc(para('plain ', text('styled', [{ type: 'textStyle', attrs: { color: '#ff0000', fontSize: '20px', fontFamily: 'Georgia' } }]))),
		)
		expect(md).toContain('<span style="')
	})

	it('顏色內層的 Markdown 格式（粗體）一併保留', () => {
		const md = expectLossless(doc(para(text('bold red', [{ type: 'bold' }, { type: 'textStyle', attrs: { color: '#ff0000' } }]))))
		expect(md).toMatch(/<span style="color: #ff0000;?">\*\*bold red\*\*<\/span>/)
	})

	it('帶顏色的螢光標記', () => {
		const md = expectLossless(doc(para(text('hl', [{ type: 'highlight', attrs: { color: '#ffff00' } }]))))
		expect(md).toContain('<mark')
	})

	it('段落與標題的對齊；未對齊的維持 Markdown', () => {
		const md = expectLossless(
			doc(
				{ type: 'paragraph', attrs: { textAlign: 'center' }, content: [text('centered '), text('b', [{ type: 'bold' }])] },
				{ type: 'heading', attrs: { level: 2, textAlign: 'right' }, content: [text('right')] },
				{ type: 'heading', attrs: { level: 3 }, content: [text('normal')] },
			),
		)
		expect(md).toContain('<p style="text-align: center;">centered <strong>b</strong></p>')
		expect(md).toContain('<h2 style="text-align: right;">right</h2>')
		expect(md).toContain('### normal')
	})

	it('有寬度或對齊的圖片', () => {
		const md = expectLossless(doc({ type: 'image', attrs: { src: 'https://x.test/a.png', alt: 'A', width: '50%', align: 'center' } }))
		expect(md).toContain('<img')
	})

	it.each([
		[
			'合併儲存格',
			[row(cell('tableHeader', [para('H1')]), cell('tableHeader', [para('H2')])), row(cell('tableCell', [para('merged')], { colspan: 2 }))],
		],
		['多段落儲存格', [row(cell('tableHeader', [para('H')])), row(cell('tableCell', [para('p1'), para('p2')]))]],
		[
			'儲存格內清單',
			[
				row(cell('tableHeader', [para('H')])),
				row(cell('tableCell', [{ type: 'bulletList', content: [{ type: 'listItem', content: [para('li')] }] }])),
			],
		],
		['欄寬', [row(cell('tableHeader', [para('H')], { colwidth: [120] })), row(cell('tableCell', [para('a')], { colwidth: [120] }))]],
	])('複雜表格（%s）整張輸出 HTML', (_label, rows) => {
		const md = expectLossless(doc({ type: 'table', content: rows as JSONContent[] }))
		expect(md).toContain('<table')
	})
})

describe('本套件節點', () => {
	it('YouTube 保留對齊、寬度與數值型別', () => {
		const md = expectLossless(
			doc({ type: 'youtube', attrs: { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', align: 'center', size: '60%' } }),
		)
		expect(md).toContain(':::youtube')
		expect(md).toContain('align="center"')
	})

	it('Details 摺疊區塊（官方 ::: 語法）', () => {
		expectLossless(
			doc({
				type: 'details',
				content: [
					{ type: 'detailsSummary', content: [text('Summary')] },
					{ type: 'detailsContent', content: [para('Hidden ', text('body', [{ type: 'bold' }]))] },
				],
			}),
		)
	})

	it('grid：巢狀內容與數值屬性', () => {
		const md = expectLossless(
			doc({
				type: 'rteGrid',
				attrs: { columns: 3, minColumns: 2 },
				content: [
					{ type: 'rteGridCell', content: [para('a'), { type: 'bulletList', content: [{ type: 'listItem', content: [para('li')] }] }] },
					{ type: 'rteGridCell', content: [para('b')] },
					{ type: 'rteGridCell', content: [para('c')] },
				],
			}),
			[GridExtension],
		)
		expect(md).toContain(':::rteGrid {columns="3" minColumns="2"}')
	})

	it('flex-columns：side 與布林 grow', () => {
		expectLossless(
			doc({
				type: 'rteFlexColumns',
				attrs: { growSide: 'left' },
				content: [
					{ type: 'rteFlexColumn', attrs: { side: 'left', grow: true }, content: [para('x')] },
					{ type: 'rteFlexColumn', attrs: { side: 'right', grow: false }, content: [para('y')] },
				],
			}),
			[FlexColumnsExtension],
		)
	})

	it('lightbox mark（沒有 Markdown 規則的 mark → HTML）', () => {
		const md = expectLossless(
			doc(para(text('open', [{ type: 'lightbox', attrs: { src: 'https://x.test/big.png', alt: 'Big', group: null } }]))),
			[LightboxExtension],
		)
		expect(md).toContain('data-lightbox-src="https://x.test/big.png"')
	})
})

describe('宿主自訂節點／mark（沒有 Markdown 規則）不會被刪除', () => {
	const Callout = Node.create({
		name: 'callout',
		group: 'block',
		content: 'paragraph+',
		addAttributes: () => ({
			tone: { default: 'info', parseHTML: (el) => el.getAttribute('data-tone'), renderHTML: (a) => ({ 'data-tone': a.tone }) },
		}),
		parseHTML: () => [{ tag: 'div[data-callout]' }],
		renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-callout': '' }), 0],
	})

	const Abbr = Mark.create({
		name: 'abbr',
		addAttributes: () => ({ title: { default: null } }),
		parseHTML: () => [{ tag: 'abbr' }],
		renderHTML: ({ HTMLAttributes }) => ['abbr', HTMLAttributes, 0],
	})

	it('自訂區塊節點', () => {
		const md = expectLossless(doc({ type: 'callout', attrs: { tone: 'warning' }, content: [para('careful')] }), [Callout])
		expect(md).toContain('data-callout')
	})

	it('自訂 mark', () => {
		expectLossless(doc(para('see ', text('HTML', [{ type: 'abbr', attrs: { title: 'HyperText' } }]))), [Abbr])
	})
})
