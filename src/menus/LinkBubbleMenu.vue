<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/vue-3/menus'
import { computed, inject } from 'vue'

import { rteDialogKey } from '../dialog/dialog'
import { promptEditLink } from '../dialog/link'
import { rteMessagesKey, zhTW } from '../i18n'
import { ExternalLinkIcon, PencilIcon, UnlinkIcon } from '../icons'

const props = defineProps<{ editor: Editor }>()

const t = inject(rteMessagesKey, zhTW)
const dialog = inject(rteDialogKey, null)

const href = computed(() => (props.editor.getAttributes('link').href as string) ?? '')

function shouldShow({ from, to }: { from: number; to: number }) {
	if (from !== to) return false
	return props.editor.isActive('link')
}

function editLink() {
	void promptEditLink(props.editor, dialog, t)
}

function openLink() {
	if (href.value) window.open(href.value, '_blank', 'noopener,noreferrer')
}
</script>

<template>
	<BubbleMenu class="rte-bubble-root" :editor="editor" plugin-key="linkBubbleMenu" :should-show="shouldShow" :options="{ placement: 'bottom' }">
		<div class="rte-bubble-menu rte-bubble-menu--link">
			<span class="rte-bubble-link-href" :title="href">{{ href }}</span>
			<div class="rte-bubble-separator" />
			<button type="button" class="rte-bubble-btn" :title="t.openInNewTab" @mousedown.prevent @click="openLink">
				<ExternalLinkIcon />
			</button>
			<button type="button" class="rte-bubble-btn" :title="t.editLink" @mousedown.prevent @click="editLink">
				<PencilIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn rte-bubble-btn--danger"
				:title="t.removeLink"
				@mousedown.prevent
				@click="editor.chain().focus().extendMarkRange('link').unsetLink().run()">
				<UnlinkIcon />
			</button>
		</div>
	</BubbleMenu>
</template>
