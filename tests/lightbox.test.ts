import { Editor } from '@tiptap/core'
import { expect, it } from 'vitest'

import { LightboxExtension } from '../src/extensions/lightbox'
import { createDefaultExtensions } from '../src/presets/createDefaultExtensions'

it('lightbox 經 HTML 匯出再匯入仍是 lightbox（不被 Link 搶先解析成一般連結）', () => {
	const mark = { type: 'lightbox', attrs: { src: 'https://x.test/big.png', alt: 'Big', group: null } }
	const editor = new Editor({
		extensions: [...createDefaultExtensions(), LightboxExtension],
		content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'open', marks: [mark] }] }] },
	})
	editor.commands.setContent(editor.getHTML())
	expect(editor.getJSON().content?.[0]?.content?.[0]?.marks).toEqual([mark])
	editor.destroy()
})
