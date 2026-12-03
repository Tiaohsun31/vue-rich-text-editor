<script setup lang="ts">
import { ref, watch, nextTick, inject } from 'vue'

import type { RteDialogService } from '../dialog/dialog'
import { rteMessagesKey, zhTW } from '../i18n'

const props = defineProps<{ service: RteDialogService }>()

const t = inject(rteMessagesKey, zhTW)
const inputRef = ref<HTMLInputElement | HTMLTextAreaElement | null>(null)
const fileRef = ref<HTMLInputElement | null>(null)

watch(
	() => props.service.state.open,
	(open) => {
		if (open && props.service.state.mode === 'prompt') {
			void nextTick(() => inputRef.value?.focus())
		}
	},
)

// 多行輸入：Enter 換行，Ctrl/⌘ + Enter 確定
function onTextareaKeydown(event: KeyboardEvent) {
	if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
		event.preventDefault()
		props.service.confirm()
	} else if (event.key === 'Escape') {
		event.preventDefault()
		props.service.cancel()
	}
}

async function onFileChange(event: Event) {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	input.value = ''
	if (!file) return
	props.service.state.value = await file.text()
	void nextTick(() => inputRef.value?.focus())
}
</script>

<template>
	<div v-if="service.state.open" class="rte-dialog" @mousedown.self="service.cancel()">
		<div
			class="rte-dialog__panel"
			:class="{ 'rte-dialog__panel--wide': service.state.multiline }"
			role="dialog"
			:aria-label="service.state.title">
			<div class="rte-dialog__title">{{ service.state.title }}</div>
			<textarea
				v-if="service.state.mode === 'prompt' && service.state.multiline"
				ref="inputRef"
				v-model="service.state.value"
				class="rte-dialog__input rte-dialog__textarea"
				rows="10"
				:placeholder="service.state.placeholder"
				@keydown="onTextareaKeydown" />
			<input
				v-else-if="service.state.mode === 'prompt'"
				ref="inputRef"
				v-model="service.state.value"
				class="rte-dialog__input"
				type="text"
				:placeholder="service.state.placeholder"
				@keydown.enter.prevent="service.confirm()"
				@keydown.esc.prevent="service.cancel()" />
			<label v-if="service.state.mode === 'prompt' && service.state.checkbox" class="rte-dialog__checkbox">
				<input v-model="service.state.checkbox.value" type="checkbox" />
				<span>{{ service.state.checkbox.label }}</span>
			</label>
			<div class="rte-dialog__actions">
				<template v-if="service.state.mode === 'prompt' && service.state.file">
					<input ref="fileRef" class="rte-dialog__file" type="file" :accept="service.state.file.accept" @change="onFileChange" />
					<button type="button" class="rte-dialog__btn rte-dialog__btn--start" @click="fileRef?.click()">
						{{ service.state.file.label }}
					</button>
				</template>
				<button v-if="service.state.mode === 'prompt'" type="button" class="rte-dialog__btn" @click="service.cancel()">
					{{ t.cancel }}
				</button>
				<button type="button" class="rte-dialog__btn rte-dialog__btn--primary" @click="service.confirm()">
					{{ t.ok }}
				</button>
			</div>
		</div>
	</div>
</template>
