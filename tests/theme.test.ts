import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue'

import RichTextEditor from '../src/components/RichTextEditor.vue'
import type { RteTheme } from '../src/types/editor'

let app: App | null = null

afterEach(() => {
	app?.unmount()
	app = null
	document.body.innerHTML = ''
})

async function mountWithTheme(theme?: RteTheme) {
	const current = ref<RteTheme | undefined>(theme)
	const host = document.createElement('div')
	document.body.appendChild(host)
	app = createApp(
		defineComponent({
			setup: () => () => h(RichTextEditor, { modelValue: '<p>hi</p>', ...(current.value ? { theme: current.value } : {}) }),
		}),
	)
	app.mount(host)
	await nextTick()
	return { root: () => host.querySelector('.rte-editor')!, current }
}

describe('theme prop', () => {
	it('預設為 light（維持既有外觀）', async () => {
		const { root } = await mountWithTheme()
		expect(root().getAttribute('data-rte-theme')).toBe('light')
	})

	it('dark / auto 寫進 data-rte-theme，且可在執行期切換', async () => {
		const { root, current } = await mountWithTheme('dark')
		expect(root().getAttribute('data-rte-theme')).toBe('dark')
		current.value = 'auto'
		await nextTick()
		expect(root().getAttribute('data-rte-theme')).toBe('auto')
	})
})

describe('editor.css 的顏色 token', () => {
	const css = readFileSync(resolve(process.cwd(), 'src/styles/editor.css'), 'utf8')

	const block = (marker: string) => {
		const start = css.indexOf(`/* ${marker}:start */`)
		const end = css.indexOf(`/* ${marker}:end */`)
		const match = start >= 0 && end > start ? [null, css.slice(start, end)] : null
		if (!match) throw new Error(`找不到 ${marker} 區段`)
		return declarations(match[1]!)
	}
	const declarations = (text: string) =>
		Object.fromEntries([...text.matchAll(/^\s*(--rte-[\w-]+|color-scheme):\s*([^;]+);/gm)].map((m) => [m[1]!, m[2]!.trim()]))

	// 淺色 token：檔案開頭第一個 .rte-editor 規則
	const light = declarations(/\.rte-editor \{([\s\S]*?)\}/.exec(css)![1]!)
	const dark = block('rte-theme-dark')
	const auto = block('rte-theme-auto')

	it('深色在 dark 與 auto（系統深色）兩段的定義完全一致', () => {
		expect(auto).toEqual(dark)
	})

	it('深色定義了每一個淺色 token（不會有漏掉而沿用淺色的顏色）', () => {
		expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort())
	})

	it('樣式中用到的 --rte-* 顏色變數都有定義', () => {
		// 版面用變數（offset、欄數）不屬於主題，有各自的預設值
		const layoutVars = new Set(['--rte-toolbar-offset', '--rte-cols', '--rte-min-cols'])
		const used = new Set([...css.matchAll(/var\((--rte-[\w-]+)/g)].map((m) => m[1]!))
		const undefinedTokens = [...used].filter((name) => !layoutVars.has(name) && !(name in light))
		expect(undefinedTokens).toEqual([])
	})
})
