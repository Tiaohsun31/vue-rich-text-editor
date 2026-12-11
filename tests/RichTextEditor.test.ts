import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, inject, nextTick, ref, type App } from 'vue'

import RichTextEditor from '../src/components/RichTextEditor.vue'
import { rteDialogKey } from '../src/dialog/dialog'
import { ImageLightbox } from '../src/extensions/image-lightbox'
import { en, rteMessagesKey } from '../src/i18n'

let app: App | null = null

afterEach(() => {
	app?.unmount()
	app = null
	document.body.innerHTML = ''
})

/** 以宿主的方式掛載：template ref 取 expose、#menus slot 放自訂元件 */
async function mountEditor(props: Record<string, unknown> = {}, menus?: (scope: { editor: Editor }) => unknown) {
	const rte = ref<InstanceType<typeof RichTextEditor> | null>(null)
	const host = document.createElement('div')
	document.body.appendChild(host)
	app = createApp(
		defineComponent({
			setup: () => () => h(RichTextEditor, { ref: rte, modelValue: '<p>hi</p>', ...props }, menus ? { menus } : undefined),
		}),
	)
	app.mount(host)
	await nextTick()
	return rte
}

describe('RichTextEditor 對宿主暴露 editor', () => {
	it('template ref 可取得 editor 實例', async () => {
		const rte = await mountEditor()
		// 型別也要是解開後的 Editor（不是 ShallowRef），宿主才能直接呼叫 API
		const editor: Editor | undefined = rte.value?.editor
		expect(editor).toBeInstanceOf(Editor)
		expect(editor?.getHTML()).toBe('<p>hi</p>')
	})
})

describe('#menus slot', () => {
	function createProbe() {
		const seen: { editor?: Editor; dialog?: unknown; t?: unknown } = {}
		const Probe = defineComponent({
			props: { editor: { type: Object, required: true } },
			setup(props) {
				seen.editor = props.editor as Editor
				seen.dialog = inject(rteDialogKey, null)
				seen.t = inject(rteMessagesKey, null)
				return () => h('span', { class: 'probe' })
			},
		})
		return { seen, Probe }
	}

	it('傳入 editor，且位於編輯器的 provide 範圍內（對話框服務與語系）', async () => {
		const { seen, Probe } = createProbe()
		const rte = await mountEditor({ locale: 'en' }, ({ editor }) => h(Probe, { editor }))

		expect(document.querySelector('.rte-editor .probe')).not.toBeNull()
		expect(seen.editor).toBe(rte.value?.editor)
		expect(seen.dialog).not.toBeNull()
		expect(seen.t).toEqual(en)
	})

	it('readonly 時不渲染（同內建 bubble menu）', async () => {
		const { Probe } = createProbe()
		await mountEditor({ readonly: true }, ({ editor }) => h(Probe, { editor }))

		expect(document.querySelector('.probe')).toBeNull()
	})
})

describe('節點上的介面文字跟著語系', () => {
	it('折疊區塊的展開鈕 aria-label', async () => {
		await mountEditor({
			locale: 'en',
			modelValue: {
				type: 'doc',
				content: [{ type: 'details', content: [{ type: 'detailsSummary' }, { type: 'detailsContent', content: [{ type: 'paragraph' }] }] }],
			},
			outputFormat: 'json',
		})

		const toggle = document.querySelector('.rte-details__toggle')
		expect(toggle?.getAttribute('aria-label')).toBe(en.detailsExpand)
	})

	it('圖片燈箱標記的提示文字', async () => {
		await mountEditor({ locale: 'en', extensions: [ImageLightbox], modelValue: '<img src="a.png" data-lightbox="true">' })

		expect(document.querySelector('.rte-image__badge')?.getAttribute('title')).toBe(en.toggleImageLightbox)
	})
})

describe('文字 bubble menu 的行內程式碼', () => {
	it('有「行內程式碼」按鈕，按下切換選取文字的 code', async () => {
		const rte = await mountEditor({ locale: 'en' })
		const editor = rte.value?.editor as Editor
		editor.commands.focus()
		editor.commands.setTextSelection({ from: 1, to: 3 })
		// BubbleMenu 外掛在顯示時才把選單放回 DOM（有 updateDelay）
		await new Promise((resolve) => setTimeout(resolve, 400))

		const button = document.querySelector<HTMLButtonElement>(`.rte-bubble-btn[title="${en.inlineCode}"]`)
		expect(button).not.toBeNull()
		button?.click()

		expect(editor.getHTML()).toBe('<p><code>hi</code></p>')
	})
})

describe('工具列色盤', () => {
	async function setup() {
		const rte = await mountEditor({ locale: 'en' })
		const editor = rte.value?.editor as Editor
		editor.commands.setTextSelection({ from: 1, to: 3 })
		await nextTick()
		const trigger = document.querySelector<HTMLButtonElement>(`.rte-toolbar-btn[title="${en.highlight}"]`)!
		const panel = () => document.querySelector<HTMLElement>('.rte-color-panel')
		const click = async (el: Element | null) => {
			el?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
			el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
			await nextTick()
		}
		return { editor, trigger, panel, click }
	}

	it('按下開啟色盤，選色後套用並關閉', async () => {
		const { editor, trigger, panel, click } = await setup()
		expect(trigger.getAttribute('aria-haspopup')).toBe('true')
		expect(panel()).toBeNull()

		await click(trigger)
		expect(trigger.getAttribute('aria-expanded')).toBe('true')
		expect(panel()?.querySelectorAll('.rte-color-swatch').length).toBeGreaterThanOrEqual(4)

		await click(panel()!.querySelector(`[aria-label="${en.colorGreen}"]`))
		editor.commands.setTextSelection({ from: 1, to: 3 })
		expect(editor.getAttributes('highlight').color).toBe('#bbf7d0')
		expect(editor.getText()).toBe('hi')
		expect(panel()).toBeNull()
		expect(trigger.classList.contains('is-active')).toBe(true)
	})

	it('目前顏色標示為已選，「移除螢光」清掉螢光', async () => {
		const { editor, trigger, panel, click } = await setup()
		editor.commands.setHighlight({ color: '#fef08a' })
		await nextTick()

		await click(trigger)
		expect(panel()!.querySelector(`[aria-label="${en.colorYellow}"]`)?.getAttribute('aria-pressed')).toBe('true')

		await click(panel()!.querySelector('.rte-color-clear'))
		expect(editor.getHTML()).toBe('<p>hi</p>')
		expect(panel()).toBeNull()
	})

	it('Esc 或點色盤外面會關閉', async () => {
		const { trigger, panel, click } = await setup()
		await click(trigger)
		panel()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
		await nextTick()
		expect(panel()).toBeNull()

		await click(trigger)
		document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		await nextTick()
		expect(panel()).toBeNull()
	})
})

describe('鍵盤操作工具列與 bubble menu', () => {
	// 用 Tab 移到按鈕再按 Enter／空白鍵，瀏覽器只送 click、不送 mousedown
	it('工具列按鈕只收到 click 也會執行', async () => {
		const rte = await mountEditor({ locale: 'en' })
		const editor = rte.value?.editor as Editor
		editor.commands.setTextSelection({ from: 1, to: 3 })
		await nextTick()

		document.querySelector<HTMLButtonElement>(`.rte-toolbar-btn[title="${en.bold}"]`)?.click()

		expect(editor.getHTML()).toBe('<p><strong>hi</strong></p>')
	})

	it('bubble menu 按鈕只收到 click 也會執行', async () => {
		const rte = await mountEditor({ locale: 'en' })
		const editor = rte.value?.editor as Editor
		editor.commands.focus()
		editor.commands.setTextSelection({ from: 1, to: 3 })
		await new Promise((resolve) => setTimeout(resolve, 400))

		document.querySelector<HTMLButtonElement>(`.rte-bubble-btn[title="${en.italic}"]`)?.click()

		expect(editor.getHTML()).toBe('<p><em>hi</em></p>')
	})

	it('按下滑鼠（mousedown）不執行動作，只保住編輯器的選取', async () => {
		const rte = await mountEditor({ locale: 'en' })
		const editor = rte.value?.editor as Editor
		editor.commands.setTextSelection({ from: 1, to: 3 })
		await nextTick()

		const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
		document.querySelector(`.rte-toolbar-btn[title="${en.bold}"]`)?.dispatchEvent(mousedown)

		expect(mousedown.defaultPrevented).toBe(true)
		expect(editor.getHTML()).toBe('<p>hi</p>')
	})
})
