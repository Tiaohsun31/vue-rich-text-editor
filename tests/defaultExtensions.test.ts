import { Editor } from '@tiptap/core'
import { describe, expect, it } from 'vitest'

import { en } from '../src/i18n'
import { createDefaultExtensions } from '../src/presets/createDefaultExtensions'

describe('createDefaultExtensions 的介面文字', () => {
	it('傳入 messages 時 placeholder 與折疊鈕標籤用該語系', () => {
		const editor = new Editor({
			extensions: createDefaultExtensions({ messages: en }),
			content: {
				type: 'doc',
				content: [{ type: 'details', content: [{ type: 'detailsSummary' }, { type: 'detailsContent', content: [{ type: 'paragraph' }] }] }],
			},
		})

		const placeholder = editor.extensionManager.extensions.find((e) => e.name === 'placeholder')
		expect(placeholder?.options.placeholder).toBe(en.placeholder)
		expect(editor.view.dom.querySelector('.rte-details__toggle')?.getAttribute('aria-label')).toBe(en.detailsExpand)
		editor.destroy()
	})

	it('placeholder 選項優先於語系預設', () => {
		const exts = createDefaultExtensions({ messages: en, placeholder: 'Write here' })
		const placeholder = exts.find((e) => e.name === 'placeholder')
		expect(placeholder?.options.placeholder).toBe('Write here')
	})
})
