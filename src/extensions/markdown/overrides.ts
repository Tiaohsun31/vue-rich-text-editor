import { Extension, flattenExtensions, getExtensionField, getHTMLFromFragment } from '@tiptap/core'
import type { AnyExtension, JSONContent, MarkdownParseHelpers, MarkdownRendererHelpers, MarkdownToken, RenderContext } from '@tiptap/core'
import { DOMParser as PMDOMParser, DOMSerializer, Fragment } from '@tiptap/pm/model'
import type { Mark as PMMark, MarkType, Schema } from '@tiptap/pm/model'

import { createHtmlTagTokenizer } from './htmlTagTokenizer'

type RenderFn = (node: JSONContent, helpers: MarkdownRendererHelpers, ctx: RenderContext) => string
type RenderWithParent = (this: { parent?: RenderFn | null }, node: JSONContent, helpers: MarkdownRendererHelpers, ctx: RenderContext) => string
type MarkJSON = { type: string; attrs?: Record<string, unknown> }

/**
 * 產生交給 MarkdownManager 的 extension 清單：編輯器原有的 extensions，其中需要補強的改用
 * `ext.extend({ renderMarkdown })` 版本（名稱、priority、schema 都與原本相同，只換 Markdown 規則，
 * 原規則經 `this.parent` 取得）。**只給 MarkdownManager 用，不影響編輯器本身。**
 *
 * 原則：**匯出不刪內容、能還原就還原**。Markdown 表達不了的部分改輸出 HTML（CommonMark 允許內嵌
 * HTML），匯入時由各節點自己的 parseHTML 還原：
 * - 有 `textAlign` 的區塊（段落、標題）→ 整個區塊輸出 HTML
 * - 複雜表格（合併儲存格、多段落、清單、欄寬、儲存格內對齊）→ 整張表輸出 HTML；簡單表格維持 GFM
 * - 圖片有寬度或非靠左對齊 → `<img>`；否則維持 `![alt](src)`
 * - 有顏色的螢光標記 → `<mark>`；否則維持官方的 `==text==`
 * - 沒有 Markdown 規則的 mark（顏色／字級／字型的 textStyle 等）→ 成對 HTML 標籤，內文仍是 Markdown
 * - 沒有 Markdown 規則的節點（宿主自訂節點等）→ HTML，不再被靜默刪除
 *
 * HTML 一律由 schema 的 renderHTML 產生，不手刻，與「匯出 HTML」一致。
 */
export function prepareMarkdownExtensions(schema: Schema, baseExtensions: AnyExtension[]): AnyExtension[] {
	const nodeToHTML = (node: JSONContent) => getHTMLFromFragment(Fragment.from(schema.nodeFromJSON(node)), schema)

	/** mark 對應的開／關標籤；無 DOM 環境或非單層元素時回傳 null（退回只輸出內文）。 */
	const markTags = (mark: PMMark): { open: string; close: string; tag: string } | null => {
		try {
			const toDOM = mark.type.spec.toDOM
			if (!toDOM) return null
			const { dom, contentDOM } = DOMSerializer.renderSpec(document, toDOM(mark, true))
			if (!(dom instanceof HTMLElement) || (contentDOM && contentDOM !== dom) || dom.childNodes.length) return null
			const tag = dom.tagName.toLowerCase()
			const close = `</${tag}>`
			const html = dom.outerHTML
			return html.endsWith(close) ? { open: html.slice(0, -close.length), close, tag } : null
		} catch {
			return null
		}
	}

	const renderMarkAsHTML: RenderFn = (node, h) => {
		const children = h.renderChildren(node)
		const type = schema.marks[node.type ?? '']
		const tags = type ? markTags(type.create(node.attrs)) : null
		return tags ? `${tags.open}${children}${tags.close}` : children
	}

	const htmlTags = new Set<string>()
	const collectTag = (type: MarkType, attrs?: Record<string, unknown>) => {
		const tags = markTags(type.create(attrs))
		if (tags) htmlTags.add(tags.tag)
	}

	/** 依節點／mark 名稱決定是否改寫 renderMarkdown；回傳 null 代表沿用原本規則。 */
	const overrideFor = (name: string, hasOwnRule: boolean): RenderWithParent | null => {
		const nodeType = schema.nodes[name]
		const markType = schema.marks[name]

		if (nodeType && hasOwnRule) {
			// 表格：GFM 每格只能放一行行內內容，表達不了的整張輸出 HTML
			if (name === 'table') {
				return function (node, h, ctx) {
					return isGfmTable(node) ? this.parent!(node, h, ctx) : nodeToHTML(node)
				}
			}
			// 圖片：ResizableImage 的寬度／對齊
			if (name === 'image') {
				return function (node, h, ctx) {
					const { width, align } = node.attrs ?? {}
					return width || (align && align !== 'left') ? nodeToHTML(node) : this.parent!(node, h, ctx)
				}
			}
			// 有對齊屬性的區塊（TextAlign 的 types，預設為段落與標題）
			if ('textAlign' in (nodeType.spec.attrs ?? {})) {
				return function (node, h, ctx) {
					return node.attrs?.textAlign ? nodeToHTML(node) : this.parent!(node, h, ctx)
				}
			}
			return null
		}

		if (nodeType && !hasOwnRule) {
			// 只處理會出現在一般內容裡的節點；tableRow、listItem 這類子節點由父節點負責輸出
			const groups = (nodeType.spec.group ?? '').split(/\s+/)
			if (name === 'doc' || name === 'text' || !(groups.includes('block') || groups.includes('inline'))) return null
			return (node) => nodeToHTML(node)
		}

		if (markType && name === 'highlight' && hasOwnRule) {
			// 官方 `==text==` 不帶顏色
			collectTag(markType, { color: '#000000' })
			return function (node, h, ctx) {
				return node.attrs?.color ? renderMarkAsHTML(node, h, ctx) : this.parent!(node, h, ctx)
			}
		}

		if (markType && !hasOwnRule) {
			collectTag(markType)
			return renderMarkAsHTML
		}

		return null
	}

	const prepared = flattenExtensions(baseExtensions).map((ext) => {
		const context = { name: ext.name, options: ext.options, storage: ext.storage }
		const hasOwnRule = !!getExtensionField(ext, 'renderMarkdown', context)
		const render = overrideFor(ext.name, hasOwnRule)
		// 已攤平：kit 的子 extension 都在清單裡，清掉 addExtensions 避免 MarkdownManager 再攤平一次造成重複
		const hasChildren = !!getExtensionField(ext, 'addExtensions', context)
		if (!render && !hasChildren) return ext
		return ext.extend({
			...(render ? { renderMarkdown: render } : {}),
			...(hasChildren ? { addExtensions: () => [] } : {}),
		})
	})

	for (const tag of htmlTags) prepared.push(createHtmlTagExtension(schema, tag))

	return prepared
}

/** 每格只有一個無對齊段落、無合併、無欄寬 → 可無損表達為 GFM 表格 */
function isGfmTable(table: JSONContent): boolean {
	return (table.content ?? []).every((row) =>
		(row.content ?? []).every((cell) => {
			const attrs = cell.attrs ?? {}
			if ((attrs.colspan ?? 1) !== 1 || (attrs.rowspan ?? 1) !== 1 || attrs.colwidth) return false
			const blocks = cell.content ?? []
			return blocks.length <= 1 && blocks.every((block) => block.type === 'paragraph' && !block.attrs?.textAlign)
		}),
	)
}

/**
 * 某個 HTML 標籤的匯入規則：`<tag …>內文</tag>` → 內文照 Markdown 解析，外層標籤交給 schema 的
 * parseDOM 判斷對應哪些 mark（textStyle、帶色 highlight、宿主自訂 mark…）。
 */
function createHtmlTagExtension(schema: Schema, tag: string): AnyExtension {
	const name = `rteHtmlTag_${tag}`
	const parser = PMDOMParser.fromSchema(schema)

	const marksFromOpenTag = (openTag: string): MarkJSON[] => {
		if (typeof document === 'undefined') return []
		const container = document.createElement('div')
		container.innerHTML = `<p>${openTag}x</${tag}></p>`
		let marks: readonly PMMark[] = []
		parser.parse(container).descendants((node) => {
			if (!node.isText) return true
			marks = node.marks
			return false
		})
		return marks.map((mark) => cleanMarkAttrs(mark))
	}

	return Extension.create({
		name,
		markdownTokenName: name,
		markdownTokenizer: createHtmlTagTokenizer(name, tag),
		parseMarkdown: (token: MarkdownToken, h: MarkdownParseHelpers) => {
			const content = h.parseInline(token.tokens ?? [])
			const marks = marksFromOpenTag(String(token.openTag ?? ''))
			return marks.length ? content.map((node) => addMarks(node, marks)) : content
		},
	})
}

/**
 * parseDOM 對沒設定的 style 屬性常回傳空字串（例如 FontFamily 讀 `style.fontFamily`），
 * 還原成屬性預設值，免得匯入後的 JSON 與原文件不一致。
 */
function cleanMarkAttrs(mark: PMMark): MarkJSON {
	const json = mark.toJSON() as MarkJSON
	if (!json.attrs) return json
	const attrs = Object.fromEntries(
		Object.entries(json.attrs).map(([key, value]) => [key, value === '' ? (mark.type.spec.attrs?.[key]?.default ?? null) : value]),
	)
	return { ...json, attrs }
}

function addMarks(node: JSONContent, marks: MarkJSON[]): JSONContent {
	if (node.type === 'text') {
		const existing = node.marks ?? []
		return { ...node, marks: [...existing, ...marks.filter((mark) => !existing.some((m) => m.type === mark.type))] }
	}
	return node.content ? { ...node, content: node.content.map((child) => addMarks(child, marks)) } : node
}
