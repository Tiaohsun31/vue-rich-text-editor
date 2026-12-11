import { Editor } from '@tiptap/core'
import type { JSONContent } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import { describe, expect, it } from 'vitest'

import { zhTW } from '../src/i18n'
import { ClearFormatting } from '../src/presets/createDefaultExtensions'
import { createDefaultToolbarItems } from '../src/toolbar/defaultToolbarItems'
import type { ToolbarButton } from '../src/toolbar/types'
import { createEditor, normalize, para, text } from './helpers'

const link = { type: 'link', attrs: { href: 'https://example.com', target: null, rel: null } }
const styled: JSONContent['marks'] = [
	{ type: 'bold' },
	{ type: 'italic' },
	{ type: 'underline' },
	{ type: 'strike' },
	{ type: 'highlight', attrs: { color: '#fef08a' } },
	{ type: 'textStyle', attrs: { color: '#dc2626', fontSize: '20px', fontFamily: 'Georgia, serif' } },
]

function selectAll(editor: Editor) {
	editor.commands.selectAll()
	return editor
}

function marksOf(doc: JSONContent): string[] {
	const names = new Set<string>()
	const walk = (node: JSONContent) => {
		node.marks?.forEach((m) => names.add(m.type))
		node.content?.forEach(walk)
	}
	walk(doc)
	return [...names].sort()
}

describe('清除格式（clearFormatting）', () => {
	it('清掉選取範圍內所有行內樣式', () => {
		const editor = selectAll(createEditor({ type: 'doc', content: [para(text('styled', styled)), para(text('code', [{ type: 'code' }]))] }))

		editor.commands.clearFormatting()

		expect(marksOf(editor.getJSON())).toEqual([])
		editor.destroy()
	})

	it('保留連結，只清掉連結上的其他樣式', () => {
		const editor = selectAll(createEditor({ type: 'doc', content: [para(text('link', [link, { type: 'bold' }]))] }))

		editor.commands.clearFormatting()

		expect(marksOf(editor.getJSON())).toEqual(['link'])
		expect(editor.getAttributes('link').href).toBe(link.attrs.href)
		editor.destroy()
	})

	it('清掉段落與標題的對齊', () => {
		const editor = selectAll(
			createEditor({
				type: 'doc',
				content: [
					{ type: 'paragraph', attrs: { textAlign: 'center' }, content: [text('p')] },
					{ type: 'heading', attrs: { level: 2, textAlign: 'right' }, content: [text('h')] },
				],
			}),
		)

		editor.commands.clearFormatting()

		const [p, h] = normalize(editor.getJSON()).content ?? []
		expect(p.attrs?.textAlign).toBeNull()
		expect(h.attrs?.textAlign).toBeNull()
		editor.destroy()
	})

	it('不改區塊結構：標題、清單、引言維持原狀', () => {
		const doc: JSONContent = {
			type: 'doc',
			content: [
				{ type: 'heading', attrs: { level: 1, textAlign: null }, content: [text('h', [{ type: 'bold' }])] },
				{ type: 'bulletList', content: [{ type: 'listItem', content: [para(text('li', [{ type: 'italic' }]))] }] },
				{ type: 'blockquote', content: [para(text('q', [{ type: 'strike' }]))] },
			],
		}
		const editor = selectAll(createEditor(doc))

		editor.commands.clearFormatting()

		const types = normalize(editor.getJSON()).content?.map((n) => n.type)
		expect(types).toEqual(['heading', 'bulletList', 'blockquote'])
		expect(marksOf(editor.getJSON())).toEqual([])
		editor.destroy()
	})

	it('沒有選取文字時：之後輸入的文字不帶樣式，並清掉目前段落的對齊', () => {
		const editor = createEditor({
			type: 'doc',
			content: [{ type: 'paragraph', attrs: { textAlign: 'center' }, content: [text('bold', [{ type: 'bold' }])] }],
		})
		// 游標放在粗體文字結尾
		editor.commands.setTextSelection(5)

		editor.commands.clearFormatting()
		editor.commands.insertContent('x')

		const [p] = normalize(editor.getJSON()).content ?? []
		expect(p.attrs?.textAlign).toBeNull()
		expect(p.content).toEqual([text('bold', [{ type: 'bold' }]), text('x')])
		editor.destroy()
	})

	it('可以復原', () => {
		const editor = selectAll(createEditor({ type: 'doc', content: [para(text('styled', styled))] }))
		const before = editor.getJSON()

		editor.commands.clearFormatting()
		editor.commands.undo()

		expect(editor.getJSON()).toEqual(before)
		editor.destroy()
	})

	it('快捷鍵 Mod-\\ 觸發清除格式', () => {
		const editor = selectAll(createEditor({ type: 'doc', content: [para(text('b', [{ type: 'bold' }]))] }))

		editor.commands.keyboardShortcut('Mod-\\')

		expect(marksOf(editor.getJSON())).toEqual([])
		editor.destroy()
	})

	it('沒有 TextAlign 的編輯器也能用（宿主以 resolveExtensions 自組時）', () => {
		const editor = new Editor({
			extensions: [StarterKit, ClearFormatting],
			content: { type: 'doc', content: [para(text('b', [{ type: 'bold' }]))] },
		})
		editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 2)))

		expect(editor.commands.clearFormatting()).toBe(true)
		expect(marksOf(editor.getJSON())).toEqual([])
		editor.destroy()
	})
})

describe('清除格式按鈕', () => {
	it('預設工具列有「清除格式」，按下會清掉樣式', () => {
		const item = createDefaultToolbarItems(zhTW).find((i) => 'name' in i && i.name === 'clearFormatting') as ToolbarButton | undefined
		expect(item?.label).toBe(zhTW.clearFormatting)

		const editor = selectAll(createEditor({ type: 'doc', content: [para(text('b', [{ type: 'bold' }]))] }))
		item?.command(editor)

		expect(marksOf(editor.getJSON())).toEqual([])
		editor.destroy()
	})
})
