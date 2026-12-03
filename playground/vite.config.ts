import { fileURLToPath } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const src = (path: string) => fileURLToPath(new URL(`../src/${path}`, import.meta.url))

/**
 * 本地 playground：以宿主的方式（套件名稱 import）使用 src/ 原始碼，改動即時生效。
 * 只供開發與手動驗證，不進 build、不隨 npm 發布。
 */
export default defineConfig({
	root: fileURLToPath(new URL('.', import.meta.url)),
	plugins: [vue()],
	resolve: {
		alias: [
			{ find: /^@tiaohsun\/vue-rich-text-editor\/styles$/, replacement: src('styles/editor.css') },
			{ find: /^@tiaohsun\/vue-rich-text-editor\/extensions\/([\w-]+)$/, replacement: src('extensions/$1/index.ts') },
			{ find: /^@tiaohsun\/vue-rich-text-editor$/, replacement: src('index.ts') },
		],
	},
	server: {
		port: 5174,
	},
})
