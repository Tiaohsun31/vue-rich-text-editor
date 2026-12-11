<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/vue-3/menus'
import { computed, inject } from 'vue'

import { rteDialogKey, promptWithFallback } from '../dialog/dialog'
import { rteMessagesKey, zhTW } from '../i18n'
import { PencilIcon, TrashIcon, AlignLeftIcon, AlignCenterIcon, AlignRightIcon, LightboxIcon } from '../icons'

const props = defineProps<{ editor: Editor }>()

const t = inject(rteMessagesKey, zhTW)
const dialog = inject(rteDialogKey, null)

// 圖片燈箱為 opt-in 擴充：僅當載入 ImageLightbox（extensions/image-lightbox）時才顯示按鈕
const lightboxEnabled = computed(() => props.editor.extensionManager.extensions.some((ext) => ext.name === 'imageLightbox'))

function shouldShow() {
	return props.editor.isActive('image')
}

function currentAlign(): string {
	return (props.editor.getAttributes('image').align as string) ?? 'left'
}

function isLightbox(): boolean {
	return props.editor.getAttributes('image').lightbox === true
}

function setAlign(align: 'left' | 'center' | 'right') {
	props.editor.chain().focus().updateAttributes('image', { align }).run()
}

function toggleLightbox() {
	props.editor.chain().focus().updateAttributes('image', { lightbox: !isLightbox() }).run()
}

function editAlt() {
	const current = (props.editor.getAttributes('image').alt as string) ?? ''
	void promptWithFallback(dialog, t.promptImageAlt, current).then((alt) => {
		if (alt !== null) {
			props.editor.chain().focus().updateAttributes('image', { alt }).run()
		}
	})
}
</script>

<template>
	<BubbleMenu class="rte-bubble-root" :editor="editor" plugin-key="imageBubbleMenu" :should-show="shouldShow" :options="{ placement: 'top' }">
		<div class="rte-bubble-menu">
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': currentAlign() === 'left' }"
				:title="t.alignLeft"
				@mousedown.prevent
				@click="setAlign('left')">
				<AlignLeftIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': currentAlign() === 'center' }"
				:title="t.alignCenter"
				@mousedown.prevent
				@click="setAlign('center')">
				<AlignCenterIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': currentAlign() === 'right' }"
				:title="t.alignRight"
				@mousedown.prevent
				@click="setAlign('right')">
				<AlignRightIcon />
			</button>

			<div class="rte-bubble-separator" />

			<button
				v-if="lightboxEnabled"
				type="button"
				class="rte-bubble-btn"
				:class="{ 'is-active': isLightbox() }"
				:title="t.toggleImageLightbox"
				@mousedown.prevent
				@click="toggleLightbox">
				<LightboxIcon />
			</button>
			<button type="button" class="rte-bubble-btn" :title="t.editAlt" @mousedown.prevent @click="editAlt">
				<PencilIcon />
			</button>
			<button
				type="button"
				class="rte-bubble-btn rte-bubble-btn--danger"
				:title="t.deleteImage"
				@mousedown.prevent
				@click="editor.chain().focus().deleteSelection().run()">
				<TrashIcon />
			</button>
		</div>
	</BubbleMenu>
</template>
