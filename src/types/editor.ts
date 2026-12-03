import type { Extensions } from '@tiptap/core'

import type { ImageUploadHandler } from './upload'

/**
 * 介面主題：`light`（預設）、`dark`，或 `auto` 依系統 `prefers-color-scheme` 切換。
 * 只影響編輯介面，不影響儲存的內容與匯出的 HTML。
 */
export type RteTheme = 'light' | 'dark' | 'auto'

export interface RichTextEditorContext {
	extensions: Extensions
}

export interface RichTextEditorOptions {
	uploadImage?: ImageUploadHandler
	extensions?: Extensions
	resolveExtensions?: (context: RichTextEditorContext) => Extensions
}
