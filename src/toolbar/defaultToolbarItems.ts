import type { Editor } from '@tiptap/core'

import { promptWithFallback, promptTextWithFallback, alertWithFallback } from '../dialog/dialog'
import { promptNewLink } from '../dialog/link'
import type { RteMessages } from '../i18n'
import { zhTW } from '../i18n'
import {
	UndoIcon,
	RedoIcon,
	BoldIcon,
	ItalicIcon,
	UnderlineIcon,
	StrikeIcon,
	Heading1Icon,
	Heading2Icon,
	Heading3Icon,
	BulletListIcon,
	OrderedListIcon,
	BlockquoteIcon,
	HorizontalRuleIcon,
	LinkIcon,
	ImageIcon,
	TableIcon,
	YoutubeIcon,
	AlignLeftIcon,
	AlignCenterIcon,
	AlignRightIcon,
	AlignJustifyIcon,
	HighlighterIcon,
	TextColorIcon,
	CodeIcon,
	CodeBlockIcon,
	ClearFormattingIcon,
	DetailsIcon,
	IndentIcon,
	OutdentIcon,
} from '../icons'
import type { ToolbarItem, ToolbarButton, ToolbarContext } from './types'

const sep: ToolbarItem = { type: 'separator' }

/**
 * 目前文字顏色 → `<input type="color">` 的初始值。
 * 以 HTML 儲存再載入後，color 屬性是 `rgb()`（瀏覽器經 CSSOM 把 #dc2626 正規化）；
 * 舊版瀏覽器的顏色輸入只接受 `#rrggbb`，其他值一律重設成黑色。
 * `#rgb`、`#rrggbb(aa)`、`rgb()`、`rgba()` 轉成 `#rrggbb`（捨棄透明度，選擇器無法表達）；
 * 其他 CSS 顏色（具名色、`hsl()` 等）原樣交給瀏覽器，新版瀏覽器會自行轉換。
 */
function toPickerColor(color: string | null | undefined): string {
	if (!color) return '#000000'
	const value = color.trim().toLowerCase()
	const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(value)?.[1]
	if (hex) return `#${hex.length <= 4 ? hex.slice(0, 3).replace(/./g, '$&$&') : hex.slice(0, 6)}`
	const rgb = /^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)/.exec(value)
	if (rgb)
		return `#${rgb
			.slice(1, 4)
			.map((channel) => toByte(channel).toString(16).padStart(2, '0'))
			.join('')}`
	return color
}

function toByte(channel: string): number {
	const n = Number.parseFloat(channel)
	return Math.round(Math.min(255, Math.max(0, channel.endsWith('%') ? (n * 255) / 100 : n)))
}

/**
 * 展開游標所在的折疊區塊。新區塊預設收起，剛包進去的內容會從畫面上消失，看起來像被刪掉。
 * `persist: false` 時展開狀態只存在 NodeView 的 DOM，沒有屬性或指令可設，
 * 只能觸發官方 NodeView 的展開鈕（根元素的直接子 button）——升級 @tiptap/extension-details 時要回歸測試。
 */
function openCurrentDetails(e: Editor) {
	const { $from } = e.state.selection
	for (let depth = $from.depth; depth > 0; depth--) {
		if ($from.node(depth).type.name !== 'details') continue
		const openClassName = (e.extensionManager.extensions.find((ext) => ext.name === 'details')?.options.openClassName as string) ?? 'is-open'
		const dom = e.view.nodeDOM($from.before(depth))
		if (!(dom instanceof HTMLElement) || dom.classList.contains(openClassName)) return
		dom.querySelector<HTMLButtonElement>(':scope > button')?.click()
		return
	}
}

/** 「匯出 HTML」按鈕工廠：複製 getHTML() 結果到剪貼簿；無法寫入剪貼簿時改以多行對話框顯示供手動複製。 */
export function createExportHtmlToolbarItem(t: RteMessages = zhTW): ToolbarButton {
	return {
		name: 'exportHtml',
		icon: CodeIcon,
		label: t.exportHtml,
		command: (e: Editor, ctx?: ToolbarContext) => {
			const html = e.getHTML()
			// 無法寫入剪貼簿時（非 HTTPS、部分 WebView、使用者拒絕權限）改以多行對話框顯示供手動複製
			const showManual = () => void promptTextWithFallback(ctx, { title: t.htmlCopyManual, initialValue: html })
			if (!navigator.clipboard) {
				showManual()
				return
			}
			navigator.clipboard.writeText(html).then(() => alertWithFallback(ctx, t.htmlCopied), showManual)
		},
	}
}

/** 預設 toolbar 工廠（依語系產生）。 */
export function createDefaultToolbarItems(t: RteMessages = zhTW): ToolbarItem[] {
	return [
		{
			name: 'undo',
			icon: UndoIcon,
			label: t.undo,
			isDisabled: (e: Editor) => !e.can().undo(),
			command: (e: Editor) => e.chain().focus().undo().run(),
		},
		{
			name: 'redo',
			icon: RedoIcon,
			label: t.redo,
			isDisabled: (e: Editor) => !e.can().redo(),
			command: (e: Editor) => e.chain().focus().redo().run(),
		},
		sep,
		{
			name: 'heading1',
			icon: Heading1Icon,
			label: t.heading1,
			isActive: (e: Editor) => e.isActive('heading', { level: 1 }),
			command: (e: Editor) => e.chain().focus().toggleHeading({ level: 1 }).run(),
		},
		{
			name: 'heading2',
			icon: Heading2Icon,
			label: t.heading2,
			isActive: (e: Editor) => e.isActive('heading', { level: 2 }),
			command: (e: Editor) => e.chain().focus().toggleHeading({ level: 2 }).run(),
		},
		{
			name: 'heading3',
			icon: Heading3Icon,
			label: t.heading3,
			isActive: (e: Editor) => e.isActive('heading', { level: 3 }),
			command: (e: Editor) => e.chain().focus().toggleHeading({ level: 3 }).run(),
		},
		sep,
		{
			type: 'dropdown',
			name: 'fontFamily',
			label: t.fontFamily,
			placeholder: t.fontFamily,
			width: 96,
			// 只列通用西文字型（同 CKEditor 預設），不帶語系假設；CJK 字型由宿主加入（見 README）。
			// 既有四項的 value 不變，舊文件的字型仍會顯示為選取。
			options: [
				{ label: 'Arial', value: 'Arial, sans-serif' },
				{ label: 'Courier New', value: '"Courier New", monospace' },
				{ label: 'Georgia', value: 'Georgia, serif' },
				{ label: 'Tahoma', value: 'Tahoma, sans-serif' },
				{ label: 'Times New Roman', value: '"Times New Roman", serif' },
				{ label: 'Trebuchet MS', value: '"Trebuchet MS", sans-serif' },
				{ label: 'Verdana', value: 'Verdana, sans-serif' },
			],
			getValue: (e: Editor) => (e.getAttributes('textStyle').fontFamily as string) ?? '',
			command: (e: Editor, value: string) => (value ? e.chain().focus().setFontFamily(value).run() : e.chain().focus().unsetFontFamily().run()),
		},
		{
			type: 'dropdown',
			name: 'fontSize',
			label: t.fontSize,
			placeholder: t.fontSize,
			width: 72,
			options: [
				{ label: '12', value: '12px' },
				{ label: '14', value: '14px' },
				{ label: '16', value: '16px' },
				{ label: '18', value: '18px' },
				{ label: '20', value: '20px' },
				{ label: '24', value: '24px' },
				{ label: '30', value: '30px' },
				{ label: '36', value: '36px' },
			],
			getValue: (e: Editor) => (e.getAttributes('textStyle').fontSize as string) ?? '',
			command: (e: Editor, value: string) => (value ? e.chain().focus().setFontSize(value).run() : e.chain().focus().unsetFontSize().run()),
		},
		sep,
		{
			name: 'bold',
			icon: BoldIcon,
			label: t.bold,
			isActive: (e: Editor) => e.isActive('bold'),
			command: (e: Editor) => e.chain().focus().toggleBold().run(),
		},
		{
			name: 'italic',
			icon: ItalicIcon,
			label: t.italic,
			isActive: (e: Editor) => e.isActive('italic'),
			command: (e: Editor) => e.chain().focus().toggleItalic().run(),
		},
		{
			name: 'underline',
			icon: UnderlineIcon,
			label: t.underline,
			isActive: (e: Editor) => e.isActive('underline'),
			command: (e: Editor) => e.chain().focus().toggleUnderline().run(),
		},
		{
			name: 'strike',
			icon: StrikeIcon,
			label: t.strike,
			isActive: (e: Editor) => e.isActive('strike'),
			command: (e: Editor) => e.chain().focus().toggleStrike().run(),
		},
		// 固定色盤（同 CKEditor 螢光筆）：只給淺色，避免選到蓋過文字的深色；第一個是原本的預設黃
		{
			type: 'colorPicker',
			name: 'highlight',
			icon: HighlighterIcon,
			label: t.highlight,
			clearLabel: t.removeHighlight,
			colors: [
				{ label: t.colorYellow, value: '#fef08a' },
				{ label: t.colorGreen, value: '#bbf7d0' },
				{ label: t.colorBlue, value: '#bfdbfe' },
				{ label: t.colorPink, value: '#fbcfe8' },
				{ label: t.colorPurple, value: '#e9d5ff' },
				{ label: t.colorOrange, value: '#fed7aa' },
			],
			isActive: (e: Editor) => e.isActive('highlight'),
			getValue: (e: Editor) => (e.getAttributes('highlight').color as string | undefined) ?? '',
			command: (e: Editor, value: string) =>
				value ? e.chain().focus().setHighlight({ color: value }).run() : e.chain().focus().unsetHighlight().run(),
		},
		{
			name: 'color',
			icon: TextColorIcon,
			label: t.textColor,
			command: (e: Editor) => {
				const input = document.createElement('input')
				input.type = 'color'
				input.value = toPickerColor(e.getAttributes('textStyle').color as string | null | undefined)
				input.style.position = 'fixed'
				input.style.opacity = '0'
				input.addEventListener('input', () => {
					e.chain().focus().setColor(input.value).run()
				})
				input.addEventListener('change', () => input.remove())
				document.body.appendChild(input)
				input.click()
			},
		},
		{
			name: 'clearFormatting',
			icon: ClearFormattingIcon,
			label: t.clearFormatting,
			command: (e: Editor) => e.chain().focus().clearFormatting().run(),
		},
		sep,
		{
			name: 'alignLeft',
			icon: AlignLeftIcon,
			label: t.alignLeft,
			isActive: (e: Editor) => e.isActive({ textAlign: 'left' }),
			command: (e: Editor) => e.chain().focus().setTextAlign('left').run(),
		},
		{
			name: 'alignCenter',
			icon: AlignCenterIcon,
			label: t.alignCenter,
			isActive: (e: Editor) => e.isActive({ textAlign: 'center' }),
			command: (e: Editor) => e.chain().focus().setTextAlign('center').run(),
		},
		{
			name: 'alignRight',
			icon: AlignRightIcon,
			label: t.alignRight,
			isActive: (e: Editor) => e.isActive({ textAlign: 'right' }),
			command: (e: Editor) => e.chain().focus().setTextAlign('right').run(),
		},
		{
			name: 'alignJustify',
			icon: AlignJustifyIcon,
			label: t.alignJustify,
			isActive: (e: Editor) => e.isActive({ textAlign: 'justify' }),
			command: (e: Editor) => e.chain().focus().setTextAlign('justify').run(),
		},
		sep,
		{
			name: 'bulletList',
			icon: BulletListIcon,
			label: t.bulletList,
			isActive: (e: Editor) => e.isActive('bulletList'),
			command: (e: Editor) => e.chain().focus().toggleBulletList().run(),
		},
		{
			name: 'orderedList',
			icon: OrderedListIcon,
			label: t.orderedList,
			isActive: (e: Editor) => e.isActive('orderedList'),
			command: (e: Editor) => e.chain().focus().toggleOrderedList().run(),
		},
		// 只作用於清單項目（Tiptap 沒有段落縮排）；鍵盤 Tab / Shift+Tab 由 ListItem 內建
		{
			name: 'outdent',
			icon: OutdentIcon,
			label: t.outdent,
			isDisabled: (e: Editor) => !e.can().liftListItem('listItem'),
			command: (e: Editor) => e.chain().focus().liftListItem('listItem').run(),
		},
		{
			name: 'indent',
			icon: IndentIcon,
			label: t.indent,
			isDisabled: (e: Editor) => !e.can().sinkListItem('listItem'),
			command: (e: Editor) => e.chain().focus().sinkListItem('listItem').run(),
		},
		{
			name: 'blockquote',
			icon: BlockquoteIcon,
			label: t.blockquote,
			isActive: (e: Editor) => e.isActive('blockquote'),
			command: (e: Editor) => e.chain().focus().toggleBlockquote().run(),
		},
		{
			name: 'codeBlock',
			icon: CodeBlockIcon,
			label: t.codeBlock,
			isActive: (e: Editor) => e.isActive('codeBlock'),
			command: (e: Editor) => e.chain().focus().toggleCodeBlock().run(),
		},
		{
			name: 'details',
			icon: DetailsIcon,
			label: t.insertDetails,
			isActive: (e: Editor) => e.isActive('details'),
			// 官方 Details 沒有 toggle 指令：在區塊內則解除，否則把選取的區塊包進內容、游標移到標題
			command: (e: Editor) => {
				if (e.isActive('details')) {
					e.chain().focus().unsetDetails().run()
					return
				}
				if (e.chain().focus().setDetails().run()) openCurrentDetails(e)
			},
		},
		sep,
		{
			name: 'link',
			icon: LinkIcon,
			label: t.link,
			isActive: (e: Editor) => e.isActive('link'),
			command: (e: Editor, ctx?: ToolbarContext) => {
				if (e.isActive('link')) {
					e.chain().focus().unsetLink().run()
					return
				}
				void promptNewLink(e, ctx, t)
			},
		},
		{
			name: 'image',
			icon: ImageIcon,
			label: t.insertImage,
			command: (e: Editor, ctx?: ToolbarContext) => {
				void promptWithFallback(ctx, t.promptImageUrl).then((src) => {
					if (src) e.chain().focus().setImage({ src }).run()
				})
			},
		},
		sep,
		{
			name: 'table',
			icon: TableIcon,
			label: t.insertTable,
			command: (e: Editor) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
		},
		{
			name: 'youtube',
			icon: YoutubeIcon,
			label: t.insertYoutube,
			command: (e: Editor, ctx?: ToolbarContext) => {
				void promptWithFallback(ctx, t.promptYoutubeUrl).then((url) => {
					if (url) e.chain().focus().setYoutubeVideo({ src: url }).run()
				})
			},
		},
		sep,
		{
			name: 'horizontalRule',
			icon: HorizontalRuleIcon,
			label: t.horizontalRule,
			command: (e: Editor) => e.chain().focus().setHorizontalRule().run(),
		},
	]
}

/** 預設（zh-TW）items，向下相容既有用法。 */
export const defaultToolbarItems: ToolbarItem[] = createDefaultToolbarItems(zhTW)

/** 預設（zh-TW）匯出 HTML 按鈕，向下相容既有用法。 */
export const exportHtmlToolbarItem: ToolbarButton = createExportHtmlToolbarItem(zhTW)
