import { Node as TiptapNode, createBlockMarkdownSpec, mergeAttributes } from '@tiptap/core'

// Callout 支持的语义类型，决定渲染样式和 data 属性。
const CALLOUT_TYPES = ['info', 'success', 'warning', 'danger']

// 统一兜底类型，防止外部传入非法值导致样式和序列化异常。
const normalizeType = (value) => {
  const type = String(value || '').toLowerCase().trim()
  return CALLOUT_TYPES.includes(type) ? type : 'info'
}

// 使用 Tiptap 官方 markdown spec 生成器，保证 parse/render 行为一致。
const calloutMarkdownSpec = createBlockMarkdownSpec({
  nodeName: 'callout',
  defaultAttributes: { type: 'info' },
  allowedAttributes: ['type']
})

// 自定义 block 节点:
// 1) HTML 侧使用 div[data-callout]
// 2) markdown 侧使用 createBlockMarkdownSpec
// 3) 暴露 setCallout 命令给工具栏/业务层调用
const Callout = TiptapNode.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  draggable: true,
  defining: true,

  addAttributes() {
    return {
      type: {
        default: 'info',
        parseHTML: (element) => normalizeType(element.getAttribute('data-callout-type')),
        renderHTML: (attributes) => ({
          'data-callout-type': normalizeType(attributes.type)
        })
      }
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const type = normalizeType(HTMLAttributes.type)

    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-callout': 'true',
        'data-callout-type': type
      }),
      0
    ]
  },

  addCommands() {
    return {
      setCallout:
        (attrs = {}, content = null) =>
        ({ commands }) => {
          const type = normalizeType(attrs.type)
          // 如果未显式传入内容，使用默认段落，确保插入后可直接编辑。
          const normalizedContent =
            Array.isArray(content) && content.length > 0
              ? content
              : [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Callout content' }]
                  }
                ]

          return commands.insertContent({
            type: this.name,
            attrs: { type },
            content: normalizedContent
          })
        }
    }
  },
  // 注意: 这里用展开写法而非 markdown: xxx，兼容当前项目的 @tiptap/markdown 版本行为。
  ...calloutMarkdownSpec
})

export { CALLOUT_TYPES }
export default Callout
