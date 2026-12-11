<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { CellSelection } from '@tiptap/pm/tables'
import { BubbleMenu } from '@tiptap/vue-3/menus'
import { inject } from 'vue'

import { rteDialogKey } from '../dialog/dialog'
import { promptNewLink } from '../dialog/link'
import { rteMessagesKey, zhTW } from '../i18n'
import { BoldIcon, ItalicIcon, UnderlineIcon, StrikeIcon, InlineCodeIcon, LinkIcon } from '../icons'

const props = defineProps<{ editor: Editor }>()

const t = inject(rteMessagesKey, zhTW)
const dialog = inject(rteDialogKey, null)

function shouldShow() {
	const { selection } = props.editor.state
	// 跨儲存格選取交給 TableBubbleMenu 處理
	if (selection instanceof CellSelection) return false
	// 圖片 / 影片為 NodeSelection（非 empty），交給各自的 bubble menu
	return !selection.empty && !props.editor.isActive('image') && !props.editor.isActive('youtube')
}

function toggleLink() {
	if (props.editor.isActive('link')) {
		props.editor.chain().focus().unsetLink().run()
		return
	}
	void promptNewLink(props.editor, dialog, t)
}
</script>

<template>
	<BubbleMenu class="rte-bubble-root" :editor="editor" plugin-key="textBubbleMenu" :should-show="shouldShow" :options="{ placement: 'top' }">
		<div class="rte-bubble-menu">
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': editor.isActive('bold') }"
				:title="t.bold"
				@mousedown.prevent
				@click="editor.chain().focus().toggleBold().run()">
				<BoldIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': editor.isActive('italic') }"
				:title="t.italic"
				@mousedown.prevent
				@click="editor.chain().focus().toggleItalic().run()">
				<ItalicIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': editor.isActive('underline') }"
				:title="t.underline"
				@mousedown.prevent
				@click="editor.chain().focus().toggleUnderline().run()">
				<UnderlineIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': editor.isActive('strike') }"
				:title="t.strike"
				@mousedown.prevent
				@click="editor.chain().focus().toggleStrike().run()">
				<StrikeIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': editor.isActive('code') }"
				:title="t.inlineCode"
				@mousedown.prevent
				@click="editor.chain().focus().toggleCode().run()">
				<InlineCodeIcon />
			</button>
			<div class="rte-bubble-separator" />
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': editor.isActive('link') }"
				:title="t.link"
				@mousedown.prevent
				@click="toggleLink">
				<LinkIcon />
			</button>
		</div>
	</BubbleMenu>
</template>
