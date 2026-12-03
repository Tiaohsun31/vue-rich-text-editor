import { Editor } from '@tiptap/core'
import type { JSONContent } from '@tiptap/core'
import { marked } from 'marked'
import { describe, expect, it, vi } from 'vitest'

import { MarkdownExtension } from '../../src/extensions/markdown'
import { createDefaultExtensions } from '../../src/presets/createDefaultExtensions'
import { createEditor, normalize, para } from '../helpers'

describe('匯入', () => {
	it('一般 Markdown（外部來源）解析成對應節點', () => {
		const editor = createEditor()
		editor.commands.setContent('# Title\n\nSome **bold** and [link](https://example.com).\n\n- a\n- b\n\n| A | B |\n| - | - |\n| 1 | 2 |\n', {
			contentType: 'markdown',
		})
		const types = normalize(editor.getJSON()).content?.map((n) => n.type)
		expect(types).toEqual(['heading', 'paragraph', 'bulletList', 'table'])
		editor.destroy()
	})

	it('Markdown 中的 HTML <span style> 解析成 textStyle，內層 Markdown 仍解析', () => {
		const editor = createEditor()
		editor.commands.setContent('<span style="color: #ff0000">red **bold**</span>', { contentType: 'markdown' })
		const nodes: JSONContent[] = editor.getJSON().content?.[0]?.content ?? []
		const bold = nodes.find((n) => n.text === 'bold')
		expect(bold?.marks?.map((m) => m.type).sort()).toEqual(['bold', 'textStyle'])
		expect(nodes.find((n) => n.text === 'red ')?.marks?.[0]?.attrs?.color).toBe('#ff0000')
		editor.destroy()
	})

	it('insertContent 插入到游標位置，不取代既有內容', () => {
		const editor = createEditor({ type: 'doc', content: [para('before'), para('after')] })
		editor.commands.setTextSelection(7) // before|
		editor.commands.insertContent('## added\n\nbody', { contentType: 'markdown' })
		expect(editor.getText({ blockSeparator: '|' })).toBe('before|added|body|after')
		editor.destroy()
	})

	it('匯入可用復原撤銷', () => {
		const editor = createEditor({ type: 'doc', content: [para('keep')] })
		editor.commands.setTextSelection(5)
		editor.commands.insertContent('\n\n## added', { contentType: 'markdown' })
		expect(editor.getText()).toContain('added')
		editor.commands.undo()
		expect(editor.getText()).not.toContain('added')
		editor.destroy()
	})

	it('初始 content 可直接給 Markdown（contentType: markdown）', () => {
		const editor = createEditor('## Hello\n\n<span style="font-size: 20px">big</span>', [], { contentType: 'markdown' })
		const json = editor.getJSON()
		expect(json.content?.[0]?.type).toBe('heading')
		expect(json.content?.[1]?.content?.[0]?.marks?.[0]).toMatchObject({ type: 'textStyle', attrs: { fontSize: '20px' } })
		editor.destroy()
	})

	it('初始 content 為 JSON 時照 JSON 載入（與官方行為一致）', () => {
		const editor = createEditor({ type: 'doc', content: [para('json')] }, [], { contentType: 'markdown' })
		expect(editor.getText()).toBe('json')
		editor.destroy()
	})
})

describe('隔離與相容', () => {
	it('每個編輯器用獨立 marked 實例：不在全域 marked 上累積 tokenizer', () => {
		const before = marked.defaults.extensions
		for (let i = 0; i < 3; i++) createEditor().destroy()
		expect(marked.defaults.extensions).toBe(before)
	})

	it('宿主自帶 marked 實例時沿用宿主的', () => {
		const editor = new Editor({ extensions: [...createDefaultExtensions(), MarkdownExtension.configure({ marked })] })
		expect(editor.markdown?.instance).toBe(marked)
		editor.destroy()
	})

	it('重複掛載時報錯而非靜默覆蓋', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {})
		const editor = new Editor({ extensions: [...createDefaultExtensions(), MarkdownExtension, MarkdownExtension.extend({ name: 'markdown2' })] })
		expect(error).toHaveBeenCalledWith(expect.stringContaining('editor.markdown 已存在'))
		error.mockRestore()
		editor.destroy()
	})

	it('未掛 MarkdownExtension 時，編輯器行為不受本套件的節點 Markdown 規則影響', () => {
		const editor = new Editor({ extensions: createDefaultExtensions() })
		expect(editor.markdown).toBeUndefined()
		editor.destroy()
	})
})
