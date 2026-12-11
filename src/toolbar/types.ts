import type { Editor } from '@tiptap/core'
import type { Component } from 'vue'

import type { LinkPromptFn, PromptFn, TextPromptFn } from '../dialog/dialog'
import type { RteMessages } from '../i18n'

/** EditorToolbar 執行 command 時帶入：文案 + 對話框服務 */
export interface ToolbarContext {
	t: RteMessages
	prompt: PromptFn
	promptLink: LinkPromptFn
	/** 多行文字輸入（可附選擇檔案）；選用——自建 ctx 的宿主可不提供，`promptTextWithFallback` 會退回 window.prompt */
	promptText?: TextPromptFn
	alert: (message: string) => Promise<void>
}

export interface ToolbarButton {
	type?: 'button'
	name: string
	icon?: Component
	label: string
	isActive?: (editor: Editor) => boolean
	isDisabled?: (editor: Editor) => boolean
	command: (editor: Editor, ctx?: ToolbarContext) => void
}

export interface ToolbarSeparator {
	type: 'separator'
}

export interface ToolbarDropdownOption {
	label: string
	value: string
}

export interface ToolbarDropdown {
	type: 'dropdown'
	name: string
	label: string
	/** 預設顯示文字（無選取時） */
	placeholder?: string
	options: ToolbarDropdownOption[]
	/** 取得目前值（對應某個 option.value，回傳空字串代表未選） */
	getValue: (editor: Editor) => string
	/** 套用所選值（空字串代表清除） */
	command: (editor: Editor, value: string) => void
	/** 下拉寬度（px） */
	width?: number
}

export interface ToolbarColorOption {
	/** 顏色名稱（tooltip 與 aria-label） */
	label: string
	/** CSS 顏色值 */
	value: string
}

/** 按鈕 + 固定色盤（同 CKEditor 的螢光筆下拉）：選色、或移除 */
export interface ToolbarColorPicker {
	type: 'colorPicker'
	name: string
	icon: Component
	label: string
	colors: ToolbarColorOption[]
	/** 色盤底部「移除」按鈕的文字 */
	clearLabel: string
	isActive?: (editor: Editor) => boolean
	/** 取得目前顏色（對應某個 colors[].value，回傳空字串代表未套用） */
	getValue: (editor: Editor) => string
	/** 套用所選顏色（空字串代表移除） */
	command: (editor: Editor, value: string) => void
}

export type ToolbarItem = ToolbarButton | ToolbarSeparator | ToolbarDropdown | ToolbarColorPicker
