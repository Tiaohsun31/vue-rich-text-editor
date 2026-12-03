import type { JSONContent } from '@tiptap/core'

const text = (value: string, marks?: JSONContent['marks']): JSONContent =>
	marks ? { type: 'text', text: value, marks } : { type: 'text', text: value }
const para = (...content: (JSONContent | string)[]): JSONContent => ({
	type: 'paragraph',
	content: content.map((c) => (typeof c === 'string' ? text(c) : c)),
})
const heading = (level: number, value: string): JSONContent => ({ type: 'heading', attrs: { level }, content: [text(value)] })
const cell = (type: 'tableHeader' | 'tableCell', value: string, attrs?: Record<string, unknown>): JSONContent => ({
	type,
	...(attrs ? { attrs } : {}),
	content: [para(value)],
})

/** 涵蓋所有功能的範例文件：每個區塊都是一個可手動驗證的情境 */
export const sampleDocument: JSONContent = {
	type: 'doc',
	content: [
		heading(1, 'Playground'),
		para(
			'這份範例涵蓋本套件的所有功能。編輯後可在右側面板檢查 v-model 輸出、匯出的 Markdown 與 HTML，並用「Markdown 來回檢查」確認轉換不遺失內容。',
		),

		heading(2, '文字格式'),
		para(
			text('粗體', [{ type: 'bold' }]),
			'、',
			text('斜體', [{ type: 'italic' }]),
			'、',
			text('底線', [{ type: 'underline' }]),
			'、',
			text('刪除線', [{ type: 'strike' }]),
			'、',
			text('行內程式碼', [{ type: 'code' }]),
			'、',
			text('連結', [{ type: 'link', attrs: { href: 'https://tiptap.dev' } }]),
			'。',
		),
		para(
			text('紅色大字', [{ type: 'textStyle', attrs: { color: '#dc2626', fontSize: '20px' } }]),
			'、',
			text('Georgia 字型', [{ type: 'textStyle', attrs: { fontFamily: 'Georgia' } }]),
			'、',
			text('黃色螢光', [{ type: 'highlight', attrs: { color: '#fef08a' } }]),
			'、',
			text('預設螢光', [{ type: 'highlight' }]),
			'、',
			text('紅色粗體', [{ type: 'bold' }, { type: 'textStyle', attrs: { color: '#dc2626' } }]),
			'。',
		),
		{ type: 'paragraph', attrs: { textAlign: 'center' }, content: [text('置中對齊的段落')] },
		{ type: 'paragraph', attrs: { textAlign: 'right' }, content: [text('靠右對齊的段落')] },
		para('文字燈箱：', text('點我放大圖片', [{ type: 'lightbox', attrs: { src: '/sample.svg', alt: '範例圖片' } }])),

		heading(2, '區塊'),
		{
			type: 'bulletList',
			content: [
				{ type: 'listItem', content: [para('項目一')] },
				{ type: 'listItem', content: [para('項目二')] },
			],
		},
		{
			type: 'orderedList',
			attrs: { start: 1 },
			content: [
				{ type: 'listItem', content: [para('第一步')] },
				{ type: 'listItem', content: [para('第二步')] },
			],
		},
		{ type: 'blockquote', content: [para('引用區塊（Ctrl/Cmd+Shift+Enter 跳出）')] },
		{ type: 'codeBlock', attrs: { language: 'ts' }, content: [text("const editor = useEditor({ content: '' })")] },
		{ type: 'horizontalRule' },
		{
			type: 'details',
			content: [
				{ type: 'detailsSummary', content: [text('折疊區塊（點擊展開）')] },
				{ type: 'detailsContent', content: [para('折疊內容')] },
			],
		},

		heading(2, '表格'),
		{
			type: 'table',
			content: [
				{ type: 'tableRow', content: [cell('tableHeader', '簡單表格'), cell('tableHeader', '欄位 B')] },
				{ type: 'tableRow', content: [cell('tableCell', 'a'), cell('tableCell', 'b')] },
			],
		},
		{
			type: 'table',
			content: [
				{ type: 'tableRow', content: [cell('tableHeader', '合併儲存格'), cell('tableHeader', '欄位 B')] },
				{ type: 'tableRow', content: [cell('tableCell', '跨兩欄', { colspan: 2 })] },
			],
		},

		heading(2, '媒體'),
		{ type: 'image', attrs: { src: '/sample.svg', alt: '範例圖片（置中、50%）', width: '50%', align: 'center' } },
		{ type: 'image', attrs: { src: '/sample.svg', alt: '範例圖片（原尺寸）' } },
		{ type: 'youtube', attrs: { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', align: 'center', size: '60%' } },

		heading(2, '版面區塊'),
		{
			type: 'rteGrid',
			attrs: { columns: 3, minColumns: 1 },
			content: [
				{ type: 'rteGridCell', content: [para('網格 1')] },
				{ type: 'rteGridCell', content: [para('網格 2')] },
				{ type: 'rteGridCell', content: [para('網格 3')] },
			],
		},
		{
			type: 'rteFlexColumns',
			attrs: { growSide: 'right' },
			content: [
				{ type: 'rteFlexColumn', attrs: { side: 'left', grow: false }, content: [para('固定寬度欄')] },
				{ type: 'rteFlexColumn', attrs: { side: 'right', grow: true }, content: [para('佔滿剩餘寬度的欄')] },
			],
		},

		heading(2, '捲動測試'),
		para('以下段落讓內容超出捲動容器，用來檢查工具列吸附（sticky toolbar）與 bubble menu 的層級。'),
		...Array.from({ length: 12 }, (_, i) => para(`填充段落 ${i + 1}：Lorem ipsum dolor sit amet, consectetur adipiscing elit.`)),
	],
}

/** 「匯入 Markdown」可直接貼上的範例 */
export const sampleMarkdown = `## 匯入的 Markdown

一段 **粗體**、*斜體* 與 [連結](https://example.com)。

- 清單項目
- 另一項

| A | B |
| - | - |
| 1 | 2 |

<span style="color: #2563eb">藍色 **粗體**</span>
`
