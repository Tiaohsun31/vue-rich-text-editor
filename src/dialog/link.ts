import type { Editor } from '@tiptap/core'

import type { RteMessages } from '../i18n'
import { promptLinkWithFallback, type LinkPromptFn, type RteLinkPromptResult } from './dialog'

/** 對話框服務或 ToolbarContext；沒有時退回 window.prompt */
type LinkPromptContext = { promptLink: LinkPromptFn } | undefined | null

// 同 CKEditor 的 link utils：`word:`（含 `https://`、`mailto:`）或非文字字元（`/`、`#`、`?`、`.`）開頭視為已有協定或站內路徑
const PROTOCOL_RE = /^((\w+:(\/{2,})?)|(\W))/i
const EMAIL_RE = /^[\S]+@((?![-_])(?:[-\w\u00a1-\uffff]{0,63}[^-_]\.))+(?:[a-z\u00a1-\uffff]{2,})$/i

/**
 * 對話框輸入的網址補協定：`example.com` → `https://example.com`、`a@b.com` → `mailto:a@b.com`。
 * Link 的 `defaultProtocol` 只在 autolink / 貼上時套用，`setLink()` 不會補，沒補的話會存成相對連結。
 */
export function normalizeLinkHref(url: string, defaultProtocol: string): string {
	const href = url.trim()
	if (!href || PROTOCOL_RE.test(href)) return href
	if (EMAIL_RE.test(href)) return `mailto:${href}`
	return `${defaultProtocol}://${href}`
}

function defaultProtocolOf(editor: Editor): string {
	return (editor.extensionManager.extensions.find((ext) => ext.name === 'link')?.options.defaultProtocol as string | undefined) ?? 'https'
}

function linkAttributes(editor: Editor, result: RteLinkPromptResult) {
	return {
		href: normalizeLinkHref(result.url, defaultProtocolOf(editor)),
		target: result.openInNewTab ? '_blank' : null,
		rel: result.openInNewTab ? 'noopener noreferrer' : null,
	}
}

/**
 * 新增連結。有選取文字時套在選取上；沒有選取時插入網址文字並設為連結（同 CKEditor / Google Docs），
 * 否則 setLink 只會設成游標的 stored mark，畫面上什麼都沒發生。
 */
export async function promptNewLink(editor: Editor, ctx: LinkPromptContext, t: RteMessages): Promise<void> {
	const result = await promptLinkWithFallback(ctx, { title: t.promptLinkUrl, checkboxLabel: t.openInNewTab })
	const text = result?.url.trim()
	if (!result || !text) return

	if (!editor.state.selection.empty) {
		editor.chain().focus().extendMarkRange('link').setLink(linkAttributes(editor, result)).run()
		return
	}

	// 顯示使用者輸入的文字（同 Google Docs），href 才補協定
	const from = editor.state.selection.from
	const to = from + text.length
	editor
		.chain()
		.focus()
		.insertContent({ type: 'text', text })
		.setTextSelection({ from, to })
		// setLink 會擋掉不允許的協定（如 javascript:），此時只留下純文字
		.setLink(linkAttributes(editor, result))
		.setTextSelection(to)
		// Link 在 autolink 時是 inclusive，不清掉的話接著輸入的字會併進連結
		.unsetMark('link')
		.run()
}

/** 編輯游標所在的連結：預填網址與「另開視窗」；清空網址即移除整條連結。 */
export async function promptEditLink(editor: Editor, ctx: LinkPromptContext, t: RteMessages): Promise<void> {
	const attrs = editor.getAttributes('link')
	const result = await promptLinkWithFallback(ctx, {
		title: t.promptEditLinkUrl,
		initialValue: (attrs.href as string) ?? '',
		checkboxLabel: t.openInNewTab,
		checkboxInitial: attrs.target === '_blank',
	})
	if (result === null) return
	if (result.url.trim() === '') {
		editor.chain().focus().extendMarkRange('link').unsetLink().run()
		return
	}
	editor.chain().focus().extendMarkRange('link').setLink(linkAttributes(editor, result)).run()
}

/** Ctrl/⌘+K：在連結上就編輯，否則新增（同 CKEditor / TinyMCE / Google Docs）。 */
export function openLinkDialog(editor: Editor, ctx: LinkPromptContext, t: RteMessages): Promise<void> {
	return editor.isActive('link') ? promptEditLink(editor, ctx, t) : promptNewLink(editor, ctx, t)
}
