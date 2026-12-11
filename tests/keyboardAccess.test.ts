import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

/** src 底下所有 .vue 檔 */
function vueFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name)
		if (statSync(path).isDirectory()) return vueFiles(path)
		return path.endsWith('.vue') ? [path] : []
	})
}

describe('按鈕動作綁在 click（鍵盤 Enter／空白鍵只送 click）', () => {
	const root = join(__dirname, '..')
	it.each(vueFiles(join(root, 'src')).map((file) => relative(root, file)))('%s 沒有把動作寫在 @mousedown', (file) => {
		// @mousedown.prevent 單獨使用（只保住選取）可以；帶 handler 的寫法鍵盤觸發不到
		const offenders = readFileSync(join(root, file), 'utf8').match(/@mousedown(\.prevent)?="[^"]*"/g) ?? []
		expect(offenders).toEqual([])
	})
})
