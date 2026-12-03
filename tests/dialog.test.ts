import { describe, expect, it, vi } from 'vitest'

import { promptLinkWithFallback } from '../src'
import type { LinkPromptFn, RteLinkPromptOptions, RteLinkPromptResult } from '../src'
import { createRteDialog, promptTextWithFallback } from '../src/dialog/dialog'

describe('對話框服務：promptText（多行 + 選擇檔案）', () => {
	it('開啟多行模式並帶入檔案按鈕設定；確定時回傳輸入值', async () => {
		const dialog = createRteDialog()
		const result = dialog.promptText({ title: 'Import', initialValue: 'a', fileAccept: '.md', fileButtonLabel: 'Choose' })

		expect(dialog.state).toMatchObject({ open: true, mode: 'prompt', multiline: true, value: 'a', file: { accept: '.md', label: 'Choose' } })
		dialog.state.value = '# x'
		dialog.confirm()
		await expect(result).resolves.toBe('# x')
		expect(dialog.state.open).toBe(false)
	})

	it('取消時回傳 null', async () => {
		const dialog = createRteDialog()
		const result = dialog.promptText({ title: 'Import' })
		expect(dialog.state.file).toBeNull()
		dialog.cancel()
		await expect(result).resolves.toBeNull()
	})

	it('之後開啟的單行 prompt／alert 會重設多行與檔案狀態', () => {
		const dialog = createRteDialog()
		void dialog.promptText({ title: 'Import', fileAccept: '.md' })
		void dialog.prompt({ title: 'URL' })
		expect(dialog.state).toMatchObject({ multiline: false, file: null })
		void dialog.promptText({ title: 'Import', fileAccept: '.md' })
		void dialog.alert('done')
		expect(dialog.state).toMatchObject({ multiline: false, file: null })
	})

	it('開新對話框時，前一個未完成的 promise 以取消收尾', async () => {
		const dialog = createRteDialog()
		const first = dialog.promptText({ title: 'A' })
		void dialog.prompt({ title: 'B' })
		await expect(first).resolves.toBeNull()
	})
})

describe('promptTextWithFallback', () => {
	it('有服務時使用服務', async () => {
		const promptText = vi.fn(async () => 'v')
		await expect(promptTextWithFallback({ promptText }, { title: 't' })).resolves.toBe('v')
	})

	it('無服務時退回 window.prompt', async () => {
		const prompt = vi.fn(() => 'fallback')
		vi.stubGlobal('prompt', prompt)
		await expect(promptTextWithFallback(null, { title: 't', initialValue: 'i' })).resolves.toBe('fallback')
		expect(prompt).toHaveBeenCalledWith('t', 'i')
		vi.unstubAllGlobals()
	})
})

describe('promptLinkWithFallback（從套件入口匯出）', () => {
	const options: RteLinkPromptOptions = { title: 'URL', initialValue: 'https://a.test', checkboxLabel: 'New tab', checkboxInitial: true }

	it('有服務時使用服務', async () => {
		const result: RteLinkPromptResult = { url: 'https://b.test', openInNewTab: false }
		const promptLink: LinkPromptFn = vi.fn(async () => result)
		await expect(promptLinkWithFallback({ promptLink }, options)).resolves.toBe(result)
		expect(promptLink).toHaveBeenCalledWith(options)
	})

	it('無服務時退回 window.prompt，勾選狀態沿用初始值；取消時回傳 null', async () => {
		const prompt = vi.fn<(title?: string, value?: string) => string | null>(() => 'https://c.test')
		vi.stubGlobal('prompt', prompt)
		await expect(promptLinkWithFallback(null, options)).resolves.toEqual({ url: 'https://c.test', openInNewTab: true })
		expect(prompt).toHaveBeenCalledWith('URL', 'https://a.test')

		prompt.mockReturnValue(null)
		await expect(promptLinkWithFallback(undefined, options)).resolves.toBeNull()
		vi.unstubAllGlobals()
	})
})
