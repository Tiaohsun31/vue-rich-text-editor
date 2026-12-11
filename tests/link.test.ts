import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue'

import RichTextEditor from '../src/components/RichTextEditor.vue'
import type { RteLinkPromptResult } from '../src/dialog/dialog'
import { normalizeLinkHref, openLinkDialog } from '../src/dialog/link'
import { en, zhTW } from '../src/i18n'
import { createEditor, para, text } from './helpers'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const link = (href: string) => ({ type: 'link', attrs: { href, target: null, rel: null } })

function ctxReturning(result: RteLinkPromptResult | null) {
	return { promptLink: vi.fn(async () => result) }
}

describe('openLinkDialog（Ctrl/⌘+K 與工具列共用的連結流程）', () => {
	it('有選取文字：開新增對話框，把連結套在選取上', async () => {
		const editor = createEditor({ type: 'doc', content: [para('hello world')] })
		editor.commands.setTextSelection({ from: 1, to: 6 })
		const ctx = ctxReturning({ url: 'https://a.test', openInNewTab: false })

		await openLinkDialog(editor, ctx, zhTW)

		expect(ctx.promptLink).toHaveBeenCalledWith({ title: zhTW.promptLinkUrl, checkboxLabel: zhTW.openInNewTab })
		expect(editor.getHTML()).toBe('<p><a href="https://a.test">hello</a> world</p>')
		editor.destroy()
	})

	it('勾選另開視窗：補 target 與 rel', async () => {
		const editor = createEditor({ type: 'doc', content: [para('hello')] })
		editor.commands.selectAll()

		await openLinkDialog(editor, ctxReturning({ url: 'https://a.test', openInNewTab: true }), zhTW)

		expect(editor.getAttributes('link')).toMatchObject({ href: 'https://a.test', target: '_blank', rel: 'noopener noreferrer' })
		editor.destroy()
	})

	it('沒有選取文字：插入網址文字並設為連結，之後輸入的字不帶連結', async () => {
		const editor = createEditor({ type: 'doc', content: [para('see ')] })
		editor.commands.setTextSelection(5)

		await openLinkDialog(editor, ctxReturning({ url: 'https://a.test', openInNewTab: false }), zhTW)
		editor.commands.insertContent('!')

		expect(editor.getHTML()).toBe('<p>see <a href="https://a.test">https://a.test</a>!</p>')
		editor.destroy()
	})

	it('不允許的協定（javascript:）不會產生連結', async () => {
		const editor = createEditor({ type: 'doc', content: [para('x')] })
		editor.commands.selectAll()

		await openLinkDialog(editor, ctxReturning({ url: 'javascript:alert(1)', openInNewTab: false }), zhTW)

		expect(editor.getHTML()).not.toContain('<a')
		editor.destroy()
	})

	it('游標在連結上：開編輯對話框並預填，可改網址', async () => {
		const editor = createEditor({
			type: 'doc',
			content: [
				para(
					text('site', [
						{ ...link('https://old.test'), attrs: { href: 'https://old.test', target: '_blank', rel: 'noopener noreferrer' } },
					]),
				),
			],
		})
		editor.commands.setTextSelection(3)
		const ctx = ctxReturning({ url: 'https://new.test', openInNewTab: false })

		await openLinkDialog(editor, ctx, en)

		expect(ctx.promptLink).toHaveBeenCalledWith({
			title: en.promptEditLinkUrl,
			initialValue: 'https://old.test',
			checkboxLabel: en.openInNewTab,
			checkboxInitial: true,
		})
		expect(editor.getHTML()).toBe('<p><a href="https://new.test">site</a></p>')
		editor.destroy()
	})

	it('編輯時清空網址：移除整條連結', async () => {
		const editor = createEditor({ type: 'doc', content: [para(text('site', [link('https://old.test')]))] })
		editor.commands.setTextSelection(3)

		await openLinkDialog(editor, ctxReturning({ url: '', openInNewTab: false }), zhTW)

		expect(editor.getHTML()).toBe('<p>site</p>')
		editor.destroy()
	})

	it('取消對話框：不改內容', async () => {
		const editor = createEditor({ type: 'doc', content: [para('hello')] })
		editor.commands.selectAll()
		const before = editor.getHTML()

		await openLinkDialog(editor, ctxReturning(null), zhTW)

		expect(editor.getHTML()).toBe(before)
		editor.destroy()
	})
})

describe('normalizeLinkHref（對話框輸入的網址補協定，同 CKEditor link.defaultProtocol）', () => {
	it.each([
		['example.com', 'https://example.com'],
		['www.example.com/path?q=1', 'https://www.example.com/path?q=1'],
		['  example.com  ', 'https://example.com'],
		['user@example.com', 'mailto:user@example.com'],
	])('補上協定：%s → %s', (input, expected) => {
		expect(normalizeLinkHref(input, 'https')).toBe(expected)
	})

	it.each([
		'https://example.com',
		'http://example.com',
		'mailto:a@b.co',
		'tel:+886212345678',
		'ftp://files.test',
		'/about',
		'#top',
		'?page=2',
		'./docs',
		'../up',
	])('已有協定或站內路徑不動：%s', (input) => {
		expect(normalizeLinkHref(input, 'https')).toBe(input)
	})

	it('沿用 Link 設定的 defaultProtocol', () => {
		expect(normalizeLinkHref('example.com', 'http')).toBe('http://example.com')
	})
})

describe('對話框輸入沒有協定的網址', () => {
	it('有選取文字：href 補上 https://', async () => {
		const editor = createEditor({ type: 'doc', content: [para('site')] })
		editor.commands.selectAll()

		await openLinkDialog(editor, ctxReturning({ url: 'example.com', openInNewTab: false }), zhTW)

		expect(editor.getHTML()).toBe('<p><a href="https://example.com">site</a></p>')
		editor.destroy()
	})

	it('沒有選取文字：顯示使用者輸入的文字，href 補上 https://', async () => {
		const editor = createEditor({ type: 'doc', content: [para('see ')] })
		editor.commands.setTextSelection(5)

		await openLinkDialog(editor, ctxReturning({ url: 'example.com', openInNewTab: false }), zhTW)

		expect(editor.getHTML()).toBe('<p>see <a href="https://example.com">example.com</a></p>')
		editor.destroy()
	})

	it('編輯既有連結：也補上 https://', async () => {
		const editor = createEditor({ type: 'doc', content: [para(text('site', [link('https://old.test')]))] })
		editor.commands.setTextSelection(3)

		await openLinkDialog(editor, ctxReturning({ url: 'new.test', openInNewTab: false }), zhTW)

		expect(editor.getHTML()).toBe('<p><a href="https://new.test">site</a></p>')
		editor.destroy()
	})

	it('編輯時只輸入空白：視同清空，移除連結', async () => {
		const editor = createEditor({ type: 'doc', content: [para(text('site', [link('https://old.test')]))] })
		editor.commands.setTextSelection(3)

		await openLinkDialog(editor, ctxReturning({ url: '   ', openInNewTab: false }), zhTW)

		expect(editor.getHTML()).toBe('<p>site</p>')
		editor.destroy()
	})
})

describe('RichTextEditor 的 Ctrl/⌘+K', () => {
	let app: App | null = null

	afterEach(() => {
		app?.unmount()
		app = null
		document.body.innerHTML = ''
	})

	/** 真的派送 keydown（Tiptap 的 keyboardShortcut() 一律回傳 true，驗不出有沒有攔截） */
	function pressModK(editor: Editor) {
		const mac = /Mac|iP(hone|[oa]d)/.test(navigator.platform)
		const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: !mac, metaKey: mac, bubbles: true, cancelable: true })
		editor.view.dom.dispatchEvent(event)
		return event
	}

	async function mount(props: Record<string, unknown> = {}) {
		const rte = ref<InstanceType<typeof RichTextEditor> | null>(null)
		const host = document.createElement('div')
		document.body.appendChild(host)
		app = createApp(defineComponent({ setup: () => () => h(RichTextEditor, { ref: rte, modelValue: '<p>hello</p>', ...props }) }))
		app.mount(host)
		await nextTick()
		return rte.value?.editor as Editor
	}

	it('開啟編輯器內的連結對話框（並攔下瀏覽器預設的 Ctrl+K）', async () => {
		const editor = await mount({ locale: 'en' })
		editor.commands.selectAll()

		const event = pressModK(editor)
		await flush()

		expect(event.defaultPrevented).toBe(true)
		expect(document.querySelector('.rte-dialog__title')?.textContent).toBe(en.promptLinkUrl)
	})

	it('readonly 時不攔截', async () => {
		const editor = await mount({ readonly: true })

		const event = pressModK(editor)
		await flush()

		expect(event.defaultPrevented).toBe(false)
		expect(document.querySelector('.rte-dialog')).toBeNull()
	})
})
