import { Editor } from '@tiptap/core'
import type { AnyExtension, JSONContent } from '@tiptap/core'

import { MarkdownExtension } from '../src/extensions/markdown'
import { createDefaultExtensions } from '../src/presets/createDefaultExtensions'

export const text = (value: string, marks?: JSONContent['marks']): JSONContent =>
	marks ? { type: 'text', text: value, marks } : { type: 'text', text: value }
export const para = (...content: (JSONContent | string)[]): JSONContent => ({
	type: 'paragraph',
	content: content.map((c) => (typeof c === 'string' ? text(c) : c)),
})

export function createEditor(
	content?: JSONContent | string,
	extra: AnyExtension[] = [],
	options: Partial<ConstructorParameters<typeof Editor>[0]> = {},
) {
	return new Editor({ extensions: [...createDefaultExtensions(), ...extra, MarkdownExtension], content, ...options })
}

/** 去掉編輯器自動補的結尾空段落（StarterKit TrailingNode），方便比對 */
export function normalize(doc: JSONContent): JSONContent {
	const content = [...(doc.content ?? [])]
	const last = content[content.length - 1]
	if (last?.type === 'paragraph' && !last.content?.length && !last.attrs?.textAlign) content.pop()
	return { ...doc, content }
}

/** JSON → Markdown → JSON；回傳中間的 Markdown 與前後兩份 JSON */
export function roundTrip(doc: JSONContent, extra: AnyExtension[] = []) {
	const source = createEditor(doc, extra)
	const before = normalize(source.getJSON())
	const markdown = source.getMarkdown()
	source.destroy()

	const target = createEditor(undefined, extra)
	target.commands.setContent(markdown, { contentType: 'markdown' })
	const after = normalize(target.getJSON())
	target.destroy()

	return { markdown, before, after }
}
