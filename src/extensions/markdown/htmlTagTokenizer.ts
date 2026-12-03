import type { MarkdownTokenizer } from '@tiptap/core'

/**
 * 成對 inline HTML 標籤（`<span style="…">內文</span>`）的 marked tokenizer。
 *
 * marked 會把 `<span>`、內文、`</span>` 拆成三個 token，@tiptap/markdown 再把它們拼回一段 HTML
 * 交給 parseHTML——結果是內文裡的 Markdown（`**粗體**`）被當成純文字。這裡改成整段吃下，
 * 內文另交 lexer 解析，做法同官方 Underline 的 `<u>` tokenizer。
 *
 * 不處理同名標籤巢狀（`<span><span></span></span>`）：匯出端每段文字只會輸出一層同名標籤。
 */
export function createHtmlTagTokenizer(name: string, tag: string): MarkdownTokenizer {
	const open = new RegExp(`^<${tag}(?=[\\s>])[^>]*>`, 'i')
	const close = `</${tag}>`

	return {
		name,
		level: 'inline',
		start: (src) => {
			const index = src.toLowerCase().indexOf(`<${tag}`)
			return index
		},
		tokenize(src, _tokens, lexer) {
			const match = open.exec(src)
			if (!match) return undefined
			const end = src.toLowerCase().indexOf(close, match[0].length)
			if (end < 0) return undefined
			const text = src.slice(match[0].length, end)
			return {
				type: name,
				raw: src.slice(0, end + close.length),
				text,
				openTag: match[0],
				tokens: lexer.inlineTokens(text),
			}
		},
	}
}
