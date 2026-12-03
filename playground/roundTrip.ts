import type { JSONContent } from '@tiptap/core'

/** 去掉結尾的空段落：編輯器會自動補一個（StarterKit TrailingNode），不算差異 */
function trimTrailingEmptyParagraphs(doc: JSONContent): JSONContent {
	const content = [...(doc.content ?? [])]
	while (content.length > 1) {
		const last = content[content.length - 1]
		if (last?.type !== 'paragraph' || last.content?.length || last.attrs?.textAlign) break
		content.pop()
	}
	return { ...doc, content }
}

/**
 * 比對兩份文件，回傳第一個差異的位置與前後值；完全相同時回傳 null。
 * 兩邊都應先經 `schema.nodeFromJSON(...).toJSON()` 正規化（補齊屬性預設值）。
 */
export function findFirstDifference(a: JSONContent, b: JSONContent): string | null {
	return diff(trimTrailingEmptyParagraphs(a), trimTrailingEmptyParagraphs(b), 'doc')
}

function diff(a: unknown, b: unknown, path: string): string | null {
	if (Object.is(a, b)) return null
	if (Array.isArray(a) && Array.isArray(b)) {
		for (let i = 0; i < Math.max(a.length, b.length); i++) {
			const found = diff(a[i], b[i], `${path}[${i}]`)
			if (found) return found
		}
		return null
	}
	if (a && b && typeof a === 'object' && typeof b === 'object') {
		const keys = new Set([...Object.keys(a), ...Object.keys(b)])
		for (const key of keys) {
			const found = diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`)
			if (found) return found
		}
		return null
	}
	return `${path}\n  原本：${JSON.stringify(a)}\n  來回後：${JSON.stringify(b)}`
}
