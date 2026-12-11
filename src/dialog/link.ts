import type { Editor } from '@tiptap/core'

import type { RteMessages } from '../i18n'
import { promptLinkWithFallback, type LinkPromptFn, type RteLinkPromptResult } from './dialog'

/** 對話框服務或 ToolbarContext；沒有時退回 window.prompt */
type LinkPromptContext = { promptLink: LinkPromptFn } | undefined | null

function linkAttributes(result: RteLinkPromptResult) {
	return {
		href: result.url,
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
	if (!result?.url) return

	if (!editor.state.selection.empty) {
		editor.chain().focus().extendMarkRange('link').setLink(linkAttributes(result)).run()
		return
	}

	const from = editor.state.selection.from
	const to = from + result.url.length
	editor
		.chain()
		.focus()
		.insertContent({ type: 'text', text: result.url })
		.setTextSelection({ from, to })
		// setLink 會擋掉不允許的協定（如 javascript:），此時只留下純文字
		.setLink(linkAttributes(result))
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
	if (result.url === '') {
		editor.chain().focus().extendMarkRange('link').unsetLink().run()
		return
	}
	editor.chain().focus().extendMarkRange('link').setLink(linkAttributes(result)).run()
}

/** Ctrl/⌘+K：在連結上就編輯，否則新增（同 CKEditor / TinyMCE / Google Docs）。 */
export function openLinkDialog(editor: Editor, ctx: LinkPromptContext, t: RteMessages): Promise<void> {
	return editor.isActive('link') ? promptEditLink(editor, ctx, t) : promptNewLink(editor, ctx, t)
}
