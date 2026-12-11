<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { nextTick, onBeforeUnmount, ref } from 'vue'

import type { ToolbarColorPicker } from '../toolbar/types'

const props = defineProps<{
	editor: Editor
	item: ToolbarColorPicker
}>()

const open = ref(false)
const current = ref('')
/** 色盤超出編輯器右緣時改成靠右對齊按鈕 */
const alignEnd = ref(false)
const root = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)

function onDocumentMousedown(event: MouseEvent) {
	if (!root.value?.contains(event.target as Node)) close()
}

function onDocumentKeydown(event: KeyboardEvent) {
	if (event.key === 'Escape') close()
}

function close() {
	if (!open.value) return
	open.value = false
	document.removeEventListener('mousedown', onDocumentMousedown, true)
	document.removeEventListener('keydown', onDocumentKeydown, true)
}

async function toggle() {
	if (open.value) return close()
	current.value = props.item.getValue(props.editor)
	alignEnd.value = false
	open.value = true
	document.addEventListener('mousedown', onDocumentMousedown, true)
	document.addEventListener('keydown', onDocumentKeydown, true)

	await nextTick()
	const bounds = root.value?.closest('.rte-editor')?.getBoundingClientRect()
	const rect = panel.value?.getBoundingClientRect()
	if (bounds && rect && rect.right > bounds.right) alignEnd.value = true
}

function choose(value: string) {
	props.item.command(props.editor, value)
	close()
}

onBeforeUnmount(close)
</script>

<template>
	<div ref="root" class="rte-toolbar-palette">
		<!-- mousedown.prevent 保住編輯器的選取；動作放 click，鍵盤 Enter／空白鍵也能操作 -->
		<button
			type="button"
			class="rte-toolbar-btn"
			:class="{ 'is-active': item.isActive?.(editor) }"
			:title="item.label"
			:aria-label="item.label"
			aria-haspopup="true"
			:aria-expanded="open"
			@mousedown.prevent
			@click="toggle">
			<component :is="item.icon" />
		</button>
		<div v-if="open" ref="panel" class="rte-color-panel" :class="{ 'rte-color-panel--end': alignEnd }" role="group" :aria-label="item.label">
			<div class="rte-color-swatches">
				<button
					v-for="color in item.colors"
					:key="color.value"
					type="button"
					class="rte-color-swatch"
					:style="{ backgroundColor: color.value }"
					:title="color.label"
					:aria-label="color.label"
					:aria-pressed="current === color.value"
					@mousedown.prevent
					@click="choose(color.value)" />
			</div>
			<button type="button" class="rte-color-clear" @mousedown.prevent @click="choose('')">{{ item.clearLabel }}</button>
		</div>
	</div>
</template>
