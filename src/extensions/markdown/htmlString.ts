import type { DOMOutputSpec, Mark, Node as PMNode } from '@tiptap/pm/model'

/**
 * 不經 DOM，直接把 ProseMirror 的 toDOM spec 轉成 HTML 字串。
 *
 * 為什麼不用 DOMSerializer / getHTMLFromFragment：ProseMirror 為了符合 CSP，`style` 是經 CSSOM
 * 設定的，瀏覽器會把它正規化（`color: #dc2626` → `color: rgb(220, 38, 38)`），匯出再匯入後屬性值
 * 就變了。這裡原樣輸出 renderHTML 給的字串，與文件屬性值一致，也不需要 DOM（SSR 可用）。
 *
 * 文字節點的 mark 逐段各自包一層（不跨相鄰節點合併），較冗長但語意相同；匯入時 ProseMirror
 * 會把相鄰的同一 mark 合併回來。
 */

const VOID_ELEMENTS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/** spec 中 hole（`0`）位置的暫代字元，用來把 mark 的輸出切成開／關標籤 */
const HOLE = '\u0000'

const escapeText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeAttr = (value: string) => escapeText(value).replace(/"/g, '&quot;')

/** toDOM 直接回傳 DOM 節點等無法字串化的 spec 時拋出，由呼叫端決定退路 */
export class UnsupportedSpecError extends Error {}

function isAttrs(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === 'object' && !Array.isArray(value) && !('nodeType' in value) && !('dom' in value)
}

/** 依 spec 輸出 HTML；hole（`0`，可在任意深度，例如 Table 的 `['tbody', 0]`）放入 content */
function renderSpec(spec: DOMOutputSpec | 0, content: string): string {
	if (spec === 0) return content
	if (typeof spec === 'string') return escapeText(spec)
	if (!Array.isArray(spec)) throw new UnsupportedSpecError('toDOM 回傳 DOM 節點，無法字串化')

	const [rawTag, second, ...rest] = spec as readonly unknown[]
	// 帶命名空間的寫法為 "namespace tag"
	const tag = String(rawTag).split(' ').pop()!
	const attrs = isAttrs(second) ? second : {}
	const children = isAttrs(second) || second === undefined ? rest : [second, ...rest]

	const attrString = Object.entries(attrs)
		.filter(([, value]) => value !== null && value !== undefined)
		.map(([name, value]) => ` ${name.split(' ').pop()}="${escapeAttr(String(value))}"`)
		.join('')

	if (VOID_ELEMENTS.has(tag)) return `<${tag}${attrString}>`
	const inner = children.map((child) => renderSpec(child as DOMOutputSpec | 0, content)).join('')
	return `<${tag}${attrString}>${inner}</${tag}>`
}

/** mark 的開／關標籤與最外層標籤名 */
export function markToTags(mark: Mark): { open: string; close: string; tag: string } {
	const toDOM = mark.type.spec.toDOM
	if (!toDOM) throw new UnsupportedSpecError(`mark ${mark.type.name} 沒有 toDOM`)
	const spec = toDOM(mark, true)
	const html = renderSpec(spec, HOLE)
	const hole = html.indexOf(HOLE)
	if (hole < 0) throw new UnsupportedSpecError(`mark ${mark.type.name} 的 toDOM 沒有內容位置`)
	const tag = Array.isArray(spec) ? String(spec[0]).split(' ').pop()! : ''
	return { open: html.slice(0, hole), close: html.slice(hole + HOLE.length), tag }
}

export function nodeToHTMLString(node: PMNode): string {
	if (node.isText) {
		let html = escapeText(node.text ?? '')
		for (let i = node.marks.length - 1; i >= 0; i--) {
			const { open, close } = markToTags(node.marks[i]!)
			html = `${open}${html}${close}`
		}
		return html
	}

	let content = ''
	node.content.forEach((child) => {
		content += nodeToHTMLString(child)
	})

	const toDOM = node.type.spec.toDOM
	return toDOM ? renderSpec(toDOM(node), content) : content
}
