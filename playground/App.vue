<script setup lang="ts">
import { RichTextEditor, createDefaultToolbarItems, createExportHtmlToolbarItem, resolveMessages } from '@tiaohsun/vue-rich-text-editor'
import type { EditorContent, RteLocale, RteTheme, ToolbarItem } from '@tiaohsun/vue-rich-text-editor'
import { FlexColumnsExtension, createFlexColumnsToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/flex-columns'
import { GridExtension, createGridToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/grid'
import { ImageLightbox } from '@tiaohsun/vue-rich-text-editor/extensions/image-lightbox'
import { ImageUploadExtension, createImageUploadToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/image-upload'
import type { ImageUploadHandler } from '@tiaohsun/vue-rich-text-editor/extensions/image-upload'
import { LightboxBubbleMenu, LightboxExtension, createLightboxToolbarItem } from '@tiaohsun/vue-rich-text-editor/extensions/lightbox'
import {
	MarkdownExtension,
	createExportMarkdownToolbarItem,
	createImportMarkdownToolbarItem,
} from '@tiaohsun/vue-rich-text-editor/extensions/markdown'
import type { JSONContent } from '@tiptap/core'
import { computed, ref } from 'vue'

import { findFirstDifference } from './roundTrip'
import { sampleDocument, sampleMarkdown } from './sample'

type OutputFormat = 'html' | 'json'
type Panel = 'model' | 'markdown' | 'html' | 'roundtrip'

// ---- 設定（locale / outputFormat 只在元件建立時讀取，切換時以 key 重新掛載）----
const locale = ref<RteLocale>('zh-TW')
const outputFormat = ref<OutputFormat>('json')
const readonly = ref(false)
const stickyToolbar = ref(true)
// 頁面本身跟著同一個主題，深色編輯器才看得出放在深色頁面上的實際效果
const theme = ref<RteTheme>('light')
const mountKey = ref(0)

const content = ref<EditorContent>(sampleDocument)

// ---- 取得 editor 實例：以 template ref 讀 RichTextEditor 暴露的 editor（重新掛載後自動換成新實例）----
const rte = ref<InstanceType<typeof RichTextEditor> | null>(null)
const editor = computed(() => rte.value?.editor ?? null)

// 圖片上傳：本機示範用 blob URL（重新整理後失效；實際專案由宿主上傳到自己的儲存）
const upload: ImageUploadHandler = async (file) => ({ url: URL.createObjectURL(file), alt: file.name })

const extensions = [
	ImageUploadExtension.configure({ upload }),
	LightboxExtension,
	ImageLightbox,
	GridExtension,
	FlexColumnsExtension,
	MarkdownExtension,
]

const toolbarItems = computed<ToolbarItem[]>(() => {
	const t = resolveMessages(locale.value)
	return [
		...createDefaultToolbarItems(t),
		{ type: 'separator' },
		createImageUploadToolbarItem(t),
		createLightboxToolbarItem(t),
		createGridToolbarItem(t),
		createFlexColumnsToolbarItem(t),
		{ type: 'separator' },
		createImportMarkdownToolbarItem(t),
		createExportMarkdownToolbarItem(t),
		createExportHtmlToolbarItem(t),
	]
})

/** 切換需要重新掛載的設定前，先把目前內容轉成新格式，避免遺失編輯中的內容 */
function remountWith(update: () => void) {
	const current = editor.value
	update()
	if (current) content.value = outputFormat.value === 'json' ? current.getJSON() : current.getHTML()
	mountKey.value++
}

function onLocaleChange(event: Event) {
	remountWith(() => (locale.value = (event.target as HTMLSelectElement).value as RteLocale))
}

function onOutputFormatChange(event: Event) {
	remountWith(() => (outputFormat.value = (event.target as HTMLSelectElement).value as OutputFormat))
}

// setContent 會觸發 update，v-model 隨之更新
function resetContent() {
	editor.value?.commands.setContent(sampleDocument)
	roundTripResult.value = null
}

function clearContent() {
	editor.value?.commands.clearContent(true)
	roundTripResult.value = null
}

async function copySampleMarkdown() {
	await navigator.clipboard?.writeText(sampleMarkdown)
	copied.value = true
	setTimeout(() => (copied.value = false), 1500)
}
const copied = ref(false)

// ---- 輸出面板 ----
const panel = ref<Panel>('model')

const modelText = computed(() => (typeof content.value === 'string' ? content.value : JSON.stringify(content.value, null, 2)))

// 依賴 v-model：每次編輯都會更新 content，面板跟著重算
const markdown = computed(() => {
	void content.value
	return editor.value?.getMarkdown() ?? ''
})

// 匯出 HTML 放進 iframe：不載任何編輯器 CSS，確認匯出內容自帶樣式
const htmlPreview = computed(() => {
	void content.value
	const html = editor.value?.getHTML() ?? ''
	return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;line-height:1.6;padding:16px;margin:0;color:#111827}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #d1d5db;padding:4px 8px}</style></head><body>${html}</body></html>`
})

// ---- Markdown 來回檢查：目前內容 → Markdown → 解析回 JSON，比對是否完全一致 ----
const roundTripResult = ref<{ ok: boolean; detail: string; markdown: string } | null>(null)

function runRoundTrip() {
	const current = editor.value
	if (!current?.markdown) return
	const md = current.getMarkdown()
	const parsed = current.schema.nodeFromJSON(current.markdown.parse(md)).toJSON() as JSONContent
	const original = current.state.doc.toJSON() as JSONContent
	const difference = findFirstDifference(original, parsed)
	roundTripResult.value = difference
		? { ok: false, detail: difference, markdown: md }
		: { ok: true, detail: '轉成 Markdown 再解析回來，文件完全相同。', markdown: md }
	panel.value = 'roundtrip'
}
</script>

<template>
	<div class="pg" :data-pg-theme="theme">
		<header class="pg-header">
			<h1 class="pg-title">vue-rich-text-editor playground</h1>
			<div class="pg-controls">
				<label>
					語系
					<select :value="locale" @change="onLocaleChange">
						<option value="zh-TW">zh-TW</option>
						<option value="zh-CN">zh-CN</option>
						<option value="en">en</option>
					</select>
				</label>
				<label>
					outputFormat
					<select :value="outputFormat" @change="onOutputFormatChange">
						<option value="json">json</option>
						<option value="html">html</option>
					</select>
				</label>
				<label>
					theme
					<select v-model="theme">
						<option value="light">light</option>
						<option value="dark">dark</option>
						<option value="auto">auto（隨系統）</option>
					</select>
				</label>
				<label><input v-model="readonly" type="checkbox" /> readonly</label>
				<label><input v-model="stickyToolbar" type="checkbox" /> stickyToolbar</label>
				<button type="button" @click="resetContent">載入範例</button>
				<button type="button" @click="clearContent">清空</button>
				<button type="button" @click="copySampleMarkdown">{{ copied ? '已複製' : '複製 Markdown 範例' }}</button>
				<button type="button" class="pg-primary" :disabled="!editor" @click="runRoundTrip">Markdown 來回檢查</button>
			</div>
		</header>

		<main class="pg-main">
			<!-- 捲動容器刻意帶 padding-top，用來檢查 sticky toolbar 的遮罩 -->
			<section class="pg-editor" aria-label="編輯器">
				<RichTextEditor
					ref="rte"
					:key="mountKey"
					v-model="content"
					:extensions="extensions"
					:toolbar-items="toolbarItems"
					:output-format="outputFormat"
					:locale="locale"
					:readonly="readonly"
					:sticky-toolbar="stickyToolbar"
					:theme="theme">
					<!-- 選用 extension 的 bubble menu 放進 #menus：在編輯器的對話框服務與語系範圍內 -->
					<template #menus="{ editor: menuEditor }">
						<LightboxBubbleMenu :editor="menuEditor" />
					</template>
				</RichTextEditor>
			</section>

			<section class="pg-output" aria-label="輸出">
				<nav class="pg-tabs">
					<button type="button" :class="{ active: panel === 'model' }" @click="panel = 'model'">v-model（{{ outputFormat }}）</button>
					<button type="button" :class="{ active: panel === 'markdown' }" @click="panel = 'markdown'">Markdown</button>
					<button type="button" :class="{ active: panel === 'html' }" @click="panel = 'html'">匯出 HTML 預覽</button>
					<button type="button" :class="{ active: panel === 'roundtrip' }" @click="panel = 'roundtrip'">來回檢查</button>
				</nav>
				<pre v-if="panel === 'model'" class="pg-code">{{ modelText }}</pre>
				<pre v-else-if="panel === 'markdown'" class="pg-code">{{ markdown }}</pre>
				<iframe v-else-if="panel === 'html'" class="pg-frame" title="匯出 HTML 預覽" :srcdoc="htmlPreview" />
				<div v-else class="pg-roundtrip">
					<p v-if="!roundTripResult" class="pg-hint">按上方「Markdown 來回檢查」，檢查目前內容轉成 Markdown 再匯入後是否完全相同。</p>
					<template v-else>
						<p :class="roundTripResult.ok ? 'pg-ok' : 'pg-fail'">{{ roundTripResult.ok ? '✅ 無遺失' : '❌ 有差異' }}</p>
						<pre class="pg-code pg-code--short">{{ roundTripResult.detail }}</pre>
						<pre class="pg-code">{{ roundTripResult.markdown }}</pre>
					</template>
				</div>
			</section>
		</main>
	</div>
</template>

<style>
* {
	box-sizing: border-box;
}

body {
	margin: 0;
	font-family: system-ui, -apple-system, 'Segoe UI', 'Noto Sans TC', sans-serif;
}

/* 頁面主題：與編輯器的 theme 同步（data-pg-theme） */
.pg {
	color-scheme: light;
	--pg-page: #f3f4f6;
	--pg-surface: #fff;
	--pg-text: #111827;
	--pg-muted: #6b7280;
	--pg-border: #d1d5db;
	--pg-border-subtle: #e5e7eb;
	--pg-hover: #f9fafb;
	--pg-active-bg: #eff6ff;
	--pg-active-border: #93c5fd;
	--pg-active-text: #1d4ed8;
	--pg-ok: #15803d;
	--pg-fail: #b91c1c;
	color: var(--pg-text);
	background: var(--pg-page);
}

.pg[data-pg-theme='dark'] {
	color-scheme: dark;
	--pg-page: #030712;
	--pg-surface: #111827;
	--pg-text: #e5e7eb;
	--pg-muted: #9ca3af;
	--pg-border: #4b5563;
	--pg-border-subtle: #374151;
	--pg-hover: #1f2937;
	--pg-active-bg: rgba(59, 130, 246, 0.2);
	--pg-active-border: #3b82f6;
	--pg-active-text: #93c5fd;
	--pg-ok: #4ade80;
	--pg-fail: #f87171;
}

@media (prefers-color-scheme: dark) {
	.pg[data-pg-theme='auto'] {
		color-scheme: dark;
		--pg-page: #030712;
		--pg-surface: #111827;
		--pg-text: #e5e7eb;
		--pg-muted: #9ca3af;
		--pg-border: #4b5563;
		--pg-border-subtle: #374151;
		--pg-hover: #1f2937;
		--pg-active-bg: rgba(59, 130, 246, 0.2);
		--pg-active-border: #3b82f6;
		--pg-active-text: #93c5fd;
		--pg-ok: #4ade80;
		--pg-fail: #f87171;
	}
}

.pg {
	display: flex;
	flex-direction: column;
	height: 100vh;
}

.pg-header {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px 16px;
	padding: 10px 16px;
	background: var(--pg-surface);
	border-bottom: 1px solid var(--pg-border-subtle);
}

.pg-title {
	margin: 0;
	font-size: 15px;
	font-weight: 600;
}

.pg-controls {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px 12px;
	font-size: 13px;
}

.pg-controls label {
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.pg-controls button,
.pg-tabs button {
	border: 1px solid var(--pg-border);
	background: var(--pg-surface);
	border-radius: 6px;
	padding: 4px 10px;
	font-size: 13px;
	cursor: pointer;
}

.pg-controls button:hover,
.pg-tabs button:hover {
	background: var(--pg-hover);
}

.pg-controls .pg-primary {
	background: #2563eb;
	border-color: #2563eb;
	color: #ffffff;
}

.pg-controls .pg-primary:disabled {
	opacity: 0.5;
	cursor: default;
}

.pg-main {
	flex: 1;
	min-height: 0;
	display: grid;
	grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
	gap: 16px;
	padding: 16px;
}

.pg-editor {
	min-height: 0;
	overflow: auto;
	padding-top: 24px;
}

.pg-output {
	min-height: 0;
	display: flex;
	flex-direction: column;
	background: var(--pg-surface);
	border: 1px solid var(--pg-border-subtle);
	border-radius: 8px;
	overflow: hidden;
}

.pg-tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	padding: 8px;
	border-bottom: 1px solid var(--pg-border-subtle);
}

.pg-tabs button.active {
	background: var(--pg-active-bg);
	border-color: var(--pg-active-border);
	color: var(--pg-active-text);
}

.pg-code {
	flex: 1;
	margin: 0;
	padding: 12px;
	overflow: auto;
	font:
		12px/1.5 ui-monospace,
		SFMono-Regular,
		Menlo,
		Consolas,
		monospace;
	white-space: pre-wrap;
	word-break: break-word;
}

.pg-code--short {
	flex: none;
	background: var(--pg-hover);
	border-bottom: 1px solid var(--pg-border-subtle);
}

.pg-frame {
	flex: 1;
	width: 100%;
	border: 0;
}

.pg-roundtrip {
	flex: 1;
	min-height: 0;
	display: flex;
	flex-direction: column;
}

.pg-hint {
	padding: 12px;
	margin: 0;
	color: var(--pg-muted);
	font-size: 13px;
}

.pg-ok,
.pg-fail {
	margin: 0;
	padding: 10px 12px;
	font-weight: 600;
}

.pg-ok {
	color: var(--pg-ok);
}

.pg-fail {
	color: var(--pg-fail);
}

@media (max-width: 960px) {
	.pg {
		height: auto;
	}

	.pg-main {
		grid-template-columns: 1fr;
	}

	.pg-editor {
		max-height: 80vh;
	}

	.pg-output {
		min-height: 400px;
	}
}
</style>
