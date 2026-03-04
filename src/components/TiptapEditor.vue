<template>
  <div :class="['editor-wrap', `theme-${theme}`, { readonly: readonly }]">
    <EditorToolbar
      :editor="editor"
      :readonly="readonly"
      :heading-levels="headingLevels"
      :alignments="alignments"
      :text-colors="textColors"
      :highlight-color="highlightColor"
      @set-link="setLink"
      @insert-callout="insertCallout"
      @add-comment="addComment"
      @trigger-image-upload="triggerImageUpload"
      @trigger-video-upload="triggerVideoUpload"
      @insert-math="insertMath"
      @reset-content="resetContent"
    />

    <div class="editor-layout">
      <div class="editor-main-column">
        <EditorCanvas
          :editor="editor"
          :readonly="readonly"
          :editor-metrics="editorMetrics"
          :block-drag-ui="blockDragUi"
          :table-ui="tableUi"
          :set-canvas-ref="setEditorCanvasRef"
          :canvas-class="[
            'editor-canvas',
            { 'block-dragging': blockDragUi.dragging },
            { 'table-active': tableUi.visible, 'table-menu-open': tableUi.rowMenuOpen || tableUi.colMenuOpen }
          ]"
          @canvas-mousemove="handleEditorCanvasMouseMove"
          @canvas-mouseleave="handleEditorCanvasMouseLeave"
          @canvas-click="handleEditorCanvasClick"
          @block-handle-mousedown="onBlockHandleMouseDown"
          @block-handle-menu-click="onBlockHandleMenuClick"
          @table-axis-toggle="toggleTableAxisMenu"
          @table-action="runTableAction"
        >
          <template #overlay>
            <SlashCommandMenu
              :open="slashMenu.open"
              :query="slashMenu.query"
              :left="slashMenu.left"
              :top="slashMenu.top"
              :selected-index="slashMenu.selectedIndex"
              :items="slashMenu.items"
              @select="selectSlashCommand"
            />
            <BlockHandleMenu
              :open="blockMenuUi.open"
              :left="blockMenuUi.left"
              :top="blockMenuUi.top"
              @action="onBlockMenuAction"
            />
            <BubbleFormatMenu
              :open="bubbleMenuUi.open"
              :left="bubbleMenuUi.left"
              :top="bubbleMenuUi.top"
              :editor="editor"
              :readonly="readonly"
              :text-colors="textColors"
              :highlight-color="highlightColor"
              @set-link="setLink"
              @add-comment="addComment"
            />
          </template>
        </EditorCanvas>
      </div>

      <CommentSidebar
        v-if="editor"
        :comment-items="commentItems"
        :active-comment-id="activeCommentId"
        :readonly="readonly"
        @focus="focusComment"
        @remove="removeComment"
      />
    </div>

    <input
      ref="imageInputRef"
      class="media-input"
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
      @change="onImagePicked"
    >
    <input
      ref="videoInputRef"
      class="media-input"
      type="file"
      accept="video/mp4,video/webm,video/ogg"
      @change="onVideoPicked"
    >
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Node as TiptapNode, mergeAttributes } from '@tiptap/core'
import { useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Color from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import { TextStyle } from '@tiptap/extension-text-style'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import CharacterCount from '@tiptap/extension-character-count'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Markdown } from '@tiptap/markdown'
import { TableKit } from '@tiptap/extension-table'
import Image from '@tiptap/extension-image'
import { MathExtension } from '@aarkue/tiptap-math-extension'
import Callout, { CALLOUT_TYPES } from '../extensions/Callout'
import Comment from '../extensions/Comment'
import { normalizeDocumentForStorage } from './editor/mediaDocumentUtils'
import { useEditorCommands } from '../editor/useEditorCommands'
import { useEditorPersistence } from '../editor/useEditorPersistence'
import { useEditorComments } from '../editor/useEditorComments'
import { useEditorMedia } from '../editor/useEditorMedia'
import { useEditorTableUi } from '../editor/useEditorTableUi'
import { useEditorBlockDrag } from '../editor/useEditorBlockDrag'
import { useEditorDocumentActions } from '../editor/useEditorDocumentActions'
import { useSlashCommands } from '../editor/useSlashCommands'
import EditorToolbar from './TiptapEditor/EditorToolbar.vue'
import EditorCanvas from './TiptapEditor/EditorCanvas.vue'
import CommentSidebar from './TiptapEditor/CommentSidebar.vue'
import SlashCommandMenu from './TiptapEditor/SlashCommandMenu.vue'
import BubbleFormatMenu from './TiptapEditor/BubbleFormatMenu.vue'
import BlockHandleMenu from './TiptapEditor/BlockHandleMenu.vue'

/**
 * 扩展 Image 节点:
 * - `src` 用于浏览器展示
 * - `sourceRef` 用于持久化（例如对象存储 key、业务资源 ID）
 * 这样可以做到“渲染地址可变、存储引用稳定”。
 */
const ExtendedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      sourceRef: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-source-ref'),
        renderHTML: (attributes) =>
          attributes.sourceRef ? { 'data-source-ref': attributes.sourceRef } : {}
      }
    }
  }
})

const LOCAL_VIDEO_OPEN = '[[video:'
const LOCAL_VIDEO_REGEX = /^\[\[video:([^\]|]*)(?:\|([^\]|]*))?(?:\|([^\]|]*))?\]\]/

const encodeVideoField = (value) => encodeURIComponent(String(value || ''))

const decodeVideoField = (value) => {
  if (!value) {
    return ''
  }
  try {
    return decodeURIComponent(value)
  } catch (error) {
    return String(value)
  }
}

const normalizeLocalVideoAttrs = (attrs = {}) => {
  const sourceRef = String(attrs.sourceRef || attrs.src || '').trim().slice(0, 1200)
  const src = String(attrs.src || sourceRef).trim().slice(0, 1200)
  const title = String(attrs.title || '').trim().slice(0, 300)
  const mime = String(attrs.mime || '').trim().slice(0, 100)

  return {
    src,
    sourceRef: sourceRef || src || null,
    title,
    mime
  }
}

const LocalVideo = TiptapNode.create({
  name: 'localVideo',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      src: {
        default: null
      },
      title: {
        default: ''
      },
      mime: {
        default: ''
      },
      sourceRef: {
        default: null
      }
    }
  },
  parseHTML() {
    return [{ tag: 'video[data-local-video]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'video',
      mergeAttributes(HTMLAttributes, {
        'data-local-video': 'true',
        'data-source-ref': HTMLAttributes.sourceRef || '',
        controls: 'true',
        preload: 'metadata'
      })
    ]
  },
  addCommands() {
    return {
      // 供业务层统一调用，避免直接操作原始 JSON。
      setLocalVideo: (attrs) => ({ commands }) => commands.insertContent({ type: this.name, attrs })
    }
  },
  parseMarkdown: (token, helpers) => {
    const attrs = normalizeLocalVideoAttrs({
      sourceRef: decodeVideoField(token.sourceRef || ''),
      src: decodeVideoField(token.src || ''),
      title: decodeVideoField(token.title || ''),
      mime: decodeVideoField(token.mime || '')
    })
    if (!attrs.sourceRef && !attrs.src) {
      return []
    }
    return helpers.createNode('localVideo', attrs)
  },
  renderMarkdown: (node) => {
    const attrs = normalizeLocalVideoAttrs(node.attrs || {})
    const fields = [attrs.sourceRef || attrs.src || '', attrs.title || '', attrs.mime || '']
    while (fields.length > 0 && !fields[fields.length - 1]) {
      fields.pop()
    }
    const encoded = fields.map((item) => encodeVideoField(item)).join('|')
    return `[[video:${encoded}]]`
  },
  markdownTokenizer: {
    name: 'localVideo',
    level: 'block',
    start: (src) => src.indexOf(LOCAL_VIDEO_OPEN),
    tokenize(src) {
      const match = LOCAL_VIDEO_REGEX.exec(src)
      if (!match) {
        return undefined
      }

      const [raw, sourceRef = '', title = '', mime = ''] = match
      return {
        type: 'localVideo',
        raw,
        sourceRef,
        src: sourceRef,
        title,
        mime
      }
    }
  }
})

const props = defineProps({
  initialContent: {
    type: [Object, String],
    default: null
  },
  contentType: {
    type: String,
    default: 'json'
  },
  readonly: {
    type: Boolean,
    default: false
  },
  theme: {
    type: String,
    default: 'notion-like'
  },
  onChange: {
    type: Function,
    default: null
  },
  onSaveStateChange: {
    type: Function,
    default: null
  },
  onMediaUpload: {
    type: Function,
    default: null
  },
  mediaUploader: {
    type: Function,
    default: null
  },
  mediaResolver: {
    type: Function,
    default: null
  },
  imageMaxMb: {
    type: Number,
    default: 5
  },
  videoMaxMb: {
    type: Number,
    default: 20
  }
})

const emit = defineEmits(['save-state-change', 'change', 'media-upload'])

// ===== 编辑器基础配置 =====
const STORAGE_KEY = 'tiptap-demo-week-2-doc'
const toBytes = (mbValue) => Math.max(1, Number(mbValue) || 1) * 1024 * 1024
const imageMaxBytes = computed(() => toBytes(props.imageMaxMb))
const videoMaxBytes = computed(() => toBytes(props.videoMaxMb))
const imageMaxMb = computed(() => Math.max(1, Number(props.imageMaxMb) || 1))
const videoMaxMb = computed(() => Math.max(1, Number(props.videoMaxMb) || 1))
const headingLevels = [1, 2, 3, 4, 5, 6]
const alignments = ['left', 'center', 'right', 'justify']
const highlightColor = '#fef08a'
const textColors = [
  { label: 'Default', value: '#37352f' },
  { label: 'Blue', value: '#0f6fff' },
  { label: 'Green', value: '#18794e' },
  { label: 'Orange', value: '#b54708' },
  { label: 'Red', value: '#c5221f' }
]

// ===== 组件运行态（UI + 交互控制）=====
const editorCanvasRef = ref(null)
const imageInputRef = ref(null)
const videoInputRef = ref(null)
const setEditorCanvasRef = (element) => {
  editorCanvasRef.value = element
}

const editorMetrics = ref({
  characters: 0,
  words: 0
})

const defaultContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: 'Week 2 Demo Editor' }]
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'This editor supports Markdown import/export, links, tables, task lists, callout blocks, and placeholder/character count.' }
      ]
    }
  ]
}

// ===== 事件桥接（内部状态 -> 外部回调）=====
const notifySaveState = (status, label) => {
  const payload = { status, label }
  emit('save-state-change', payload)

  if (typeof props.onSaveStateChange === 'function') {
    props.onSaveStateChange(payload)
  }
}

const notifyMediaUpload = (payload) => {
  emit('media-upload', payload)

  if (typeof props.onMediaUpload === 'function') {
    props.onMediaUpload(payload)
  }
}

// 输出统一 change payload，供父组件做共享同步和导出缓存。
const notifyChange = (instance) => {
  const serializableJson = normalizeDocumentForStorage(instance.getJSON())
  const payload = {
    json: serializableJson,
    html: instance.getHTML(),
    markdown: typeof instance.getMarkdown === 'function' ? instance.getMarkdown() : ''
  }

  emit('change', payload)

  if (typeof props.onChange === 'function') {
    props.onChange(payload)
  }
}

const updateMetrics = (instance) => {
  const characterCountStorage = instance.storage.characterCount
  editorMetrics.value = {
    characters: characterCountStorage.characters(),
    words: characterCountStorage.words()
  }
}

let editor = null
const blockMenuUi = ref({
  open: false,
  left: 0,
  top: 0,
  sourceIndex: -1
})
const bubbleMenuUi = ref({
  open: false,
  left: 0,
  top: 0
})
const closeBlockMenu = () => {
  blockMenuUi.value.open = false
}
const closeBubbleMenu = () => {
  bubbleMenuUi.value.open = false
}
let updateSlashMenuImpl = () => {}
let handleSlashKeyDownImpl = () => false
let updateBubbleMenuImpl = () => {}

const {
  tableUi,
  hideTableControls,
  updateTableControls,
  toggleTableAxisMenu,
  runTableAction,
  handleTableDocumentClick
} = useEditorTableUi({
  getEditor: () => editor?.value || null,
  editorCanvasRef,
  isReadonly: () => props.readonly,
  defer: (callback) => nextTick(callback)
})

const {
  blockDragUi,
  getScrollContainer,
  hideBlockHandle,
  endBlockDrag,
  onBlockHandleMouseDown,
  handleEditorCanvasMouseMove,
  handleEditorCanvasMouseLeave
} = useEditorBlockDrag({
  getEditor: () => editor?.value || null,
  editorCanvasRef,
  isReadonly: () => props.readonly,
  persistContent: (instance) => persistContent(instance),
  notifySaveState,
  defer: (callback) => nextTick(callback)
})

const {
  clearPersistTimer,
  clearPersistedDraft,
  resolveInitialDocument,
  persistContent,
  hydrateEditorMediaSources,
  schedulePersist,
  dispose: disposePersistence
} = useEditorPersistence({
  storageKey: STORAGE_KEY,
  defaultContent,
  initialContent: props.initialContent,
  contentType: props.contentType,
  serializeDoc: normalizeDocumentForStorage,
  notifySaveState,
  notifyChange,
  updateMetrics,
  updateTableControls,
  mediaResolver: props.mediaResolver,
  notifyMediaUpload
})

const {
  commentItems,
  activeCommentId,
  setActiveCommentId,
  refreshCommentItems,
  syncActiveCommentFromSelection,
  addComment,
  removeComment,
  handleCommentSpanClick
} = useEditorComments({
  getEditor: () => editor?.value || null,
  isReadonly: () => props.readonly,
  persistContent,
  notifySaveState
})

const {
  triggerImageUpload,
  triggerVideoUpload,
  onImagePicked,
  onVideoPicked
} = useEditorMedia({
  getEditor: () => editor?.value || null,
  isReadonly: () => props.readonly,
  imageInputRef,
  videoInputRef,
  imageMaxBytes,
  videoMaxBytes,
  imageMaxMb,
  videoMaxMb,
  mediaUploader: props.mediaUploader,
  mediaResolver: props.mediaResolver,
  notifyMediaUpload,
  persistContent
})

const initialDocument = resolveInitialDocument()

// 编辑器生命周期:
// - onCreate: 初始化统计、持久化、媒体回填
// - onUpdate: 去抖保存 + 评论侧栏同步
// - onSelectionUpdate: 表格浮层和评论激活态同步
editor = useEditor({
  content: initialDocument.content,
  contentType: initialDocument.contentType,
  editable: !props.readonly,
  editorProps: {
    handleKeyDown: (_view, event) => handleSlashKeyDownImpl(event)
  },
  extensions: [
    StarterKit.configure({
      heading: {
        levels: headingLevels
      }
    }),
    Underline,
    TextStyle,
    Color,
    Highlight.configure({
      multicolor: true
    }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      protocols: ['http', 'https', 'mailto']
    }),
    TextAlign.configure({
      types: ['heading', 'paragraph']
    }),
    Placeholder.configure({
      placeholder: 'Type "/" for commands later. This is Week 2 desktop demo.'
    }),
    CharacterCount,
    TaskList,
    TaskItem.configure({
      nested: true
    }),
    ExtendedImage.configure({
      inline: false
    }),
    LocalVideo,
    Callout,
    Comment,
    MathExtension.configure({
      evaluation: false,
      delimiters: 'dollar'
    }),
    TableKit.configure({
      resizable: false
    }),
    Markdown
  ],
  onCreate: ({ editor: instance }) => {
    updateMetrics(instance)
    refreshCommentItems(instance)
    syncActiveCommentFromSelection(instance)
    persistContent(instance)
    updateSlashMenuImpl(instance)
    updateBubbleMenuImpl(instance)
    nextTick(async () => {
      await hydrateEditorMediaSources(instance)
      updateTableControls(instance)
      refreshCommentItems(instance)
      updateSlashMenuImpl(instance)
      updateBubbleMenuImpl(instance)
    })
  },
  onUpdate: ({ editor: instance }) => {
    updateMetrics(instance)
    refreshCommentItems(instance)
    syncActiveCommentFromSelection(instance)
    schedulePersist(instance)
    updateSlashMenuImpl(instance)
    updateBubbleMenuImpl(instance)
  },
  onSelectionUpdate: ({ editor: instance }) => {
    updateTableControls(instance)
    syncActiveCommentFromSelection(instance)
    updateSlashMenuImpl(instance)
    updateBubbleMenuImpl(instance)
  }
})

watch(
  () => props.readonly,
  (readonlyValue) => {
    if (editor.value) {
      editor.value.setEditable(!readonlyValue)
      notifySaveState('ready', readonlyValue ? 'Readonly mode' : 'Editing mode')
      if (readonlyValue) {
        // 进入只读态时，关闭所有浮层/拖拽状态。
        hideTableControls()
        hideBlockHandle()
        endBlockDrag(false)
        closeBlockMenu()
        closeBubbleMenu()
      } else {
        nextTick(() => updateTableControls(editor.value))
      }
    }
  },
  { immediate: true }
)

const handleViewportChange = () => {
  if (editor.value) {
    updateTableControls(editor.value)
    updateBubbleMenuImpl(editor.value)
  }
}

// 点击正文中的评论高亮片段时，同步右侧评论激活态。
const handleEditorCanvasClick = (event) => {
  handleCommentSpanClick(event)
}

// 点击画布外区域时关闭表格菜单，避免悬浮菜单残留。
const handleDocumentClick = (event) => {
  handleTableDocumentClick(event)
  const target = event?.target
  const keepBlockMenu = target?.closest?.('.block-handle-menu,.block-menu-trigger')
  if (!keepBlockMenu) {
    blockMenuUi.value.open = false
  }
  const keepSlashMenu = target?.closest?.('.slash-command-menu')
  if (!keepSlashMenu && slashMenu.value.open) {
    closeSlashMenu()
  }
  const keepBubbleMenu = target?.closest?.('.bubble-format-menu')
  const clickInsideEditorCanvas = editorCanvasRef.value?.contains?.(target)
  if (!keepBubbleMenu && !clickInsideEditorCanvas) {
    closeBubbleMenu()
  }
}

onMounted(() => {
  // 统一挂载窗口级监听。
  window.addEventListener('resize', handleViewportChange)
  window.addEventListener('scroll', handleViewportChange, true)
  document.addEventListener('click', handleDocumentClick)
})

const {
  focusComment,
  selectRange,
  scrollToSelection,
  jumpToHeading,
  jumpToText,
  getVisibleRange,
  getVisibleContent,
  inspectTextNodes
} = useEditorCommands({
  editor,
  commentItems,
  setActiveCommentId,
  getScrollContainer
})

const {
  setLink,
  insertCallout,
  insertMath,
  resetContent,
  importMarkdown,
  exportMarkdown
} = useEditorDocumentActions({
  getEditor: () => editor?.value || null,
  isReadonly: () => props.readonly,
  calloutTypes: CALLOUT_TYPES,
  defer: (callback) => nextTick(callback),
  defaultContent,
  clearPersistTimer,
  clearPersistedDraft,
  persistContent,
  refreshCommentItems,
  syncActiveCommentFromSelection,
  notifySaveState,
  hideTableControls,
  hydrateEditorMediaSources,
  updateTableControls
})

const runWithEditor = (handler) => {
  const instance = editor?.value || null
  if (!instance || props.readonly || typeof handler !== 'function') {
    return false
  }
  return handler(instance) === true
}

const resolveSelectedTopLevelBlockIndex = (instance) => {
  if (!instance?.state?.doc) {
    return -1
  }
  const cursorPos = Number(instance.state.selection?.from || 0)
  let matchedIndex = -1
  instance.state.doc.forEach((node, offset, index) => {
    const from = offset + 1
    const to = Math.max(from, offset + node.nodeSize - 1)
    if (matchedIndex === -1 && cursorPos >= from && cursorPos <= to) {
      matchedIndex = index
    }
  })
  return matchedIndex
}

const focusTopLevelBlockByIndex = (index) => {
  return runWithEditor((instance) => {
    if (!Number.isInteger(index) || index < 0) {
      return false
    }
    const editorRoot = editorCanvasRef.value?.querySelector?.('.tiptap')
    const blockElement = editorRoot?.children?.[index]
    if (!blockElement) {
      return false
    }
    const rect = blockElement.getBoundingClientRect()
    const x = Math.max(rect.left + 8, Math.min(rect.right - 8, rect.left + 24))
    const y = Math.max(rect.top + 3, Math.min(rect.bottom - 3, rect.top + 12))
    const posInfo = instance.view.posAtCoords({ left: x, top: y })
    if (!posInfo || !Number.isInteger(posInfo.pos)) {
      return false
    }
    return instance.chain().focus().setTextSelection(posInfo.pos).run()
  })
}

const duplicateOrDeleteTopLevelBlock = (mode) => {
  return runWithEditor((instance) => {
    const sourceIndex =
      blockMenuUi.value.sourceIndex >= 0
        ? blockMenuUi.value.sourceIndex
        : resolveSelectedTopLevelBlockIndex(instance)
    const docJson = instance.getJSON()
    if (!Array.isArray(docJson?.content) || sourceIndex < 0 || sourceIndex >= docJson.content.length) {
      return false
    }

    const nextContent = [...docJson.content]
    if (mode === 'duplicate') {
      const sourceNode = nextContent[sourceIndex]
      if (!sourceNode) {
        return false
      }
      nextContent.splice(sourceIndex + 1, 0, JSON.parse(JSON.stringify(sourceNode)))
    } else if (mode === 'delete') {
      nextContent.splice(sourceIndex, 1)
      if (nextContent.length === 0) {
        nextContent.push({ type: 'paragraph' })
      }
    } else {
      return false
    }

    instance.commands.setContent(
      {
        ...docJson,
        content: nextContent
      },
      false
    )
    persistContent(instance)
    refreshCommentItems(instance)
    syncActiveCommentFromSelection(instance)
    notifySaveState('saved', mode === 'duplicate' ? 'Block duplicated' : 'Block deleted')
    nextTick(() => updateTableControls(instance))
    return true
  })
}

const slashCommands = () => [
  {
    id: 'paragraph',
    label: 'Paragraph',
    group: 'Text',
    keywords: ['text', 'p'],
    run: (instance) => instance.chain().focus().setParagraph().run()
  },
  ...headingLevels.map((level) => ({
    id: `heading-${level}`,
    label: `Heading ${level}`,
    group: 'Text',
    keywords: ['title', `h${level}`],
    run: (instance) => instance.chain().focus().setHeading({ level }).run()
  })),
  {
    id: 'bullet-list',
    label: 'Bullet List',
    group: 'List',
    keywords: ['ul', 'list'],
    run: (instance) => instance.chain().focus().toggleBulletList().run()
  },
  {
    id: 'ordered-list',
    label: 'Numbered List',
    group: 'List',
    keywords: ['ol', 'number'],
    run: (instance) => instance.chain().focus().toggleOrderedList().run()
  },
  {
    id: 'task-list',
    label: 'Task List',
    group: 'List',
    keywords: ['todo', 'checkbox'],
    run: (instance) => instance.chain().focus().toggleTaskList().run()
  },
  {
    id: 'quote',
    label: 'Quote',
    group: 'Block',
    keywords: ['blockquote'],
    run: (instance) => instance.chain().focus().toggleBlockquote().run()
  },
  {
    id: 'code',
    label: 'Code Block',
    group: 'Block',
    keywords: ['code'],
    run: (instance) => instance.chain().focus().toggleCodeBlock().run()
  },
  {
    id: 'rule',
    label: 'Horizontal Rule',
    group: 'Block',
    keywords: ['divider', 'line'],
    run: (instance) => instance.chain().focus().setHorizontalRule().run()
  },
  {
    id: 'callout',
    label: 'Callout',
    group: 'Block',
    keywords: ['hint', 'notice'],
    run: () => insertCallout()
  },
  {
    id: 'table',
    label: 'Table',
    group: 'Table',
    keywords: ['grid'],
    run: (instance) => instance.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
  },
  {
    id: 'image',
    label: 'Image',
    group: 'Media',
    keywords: ['upload', 'photo'],
    run: () => triggerImageUpload()
  },
  {
    id: 'video',
    label: 'Video',
    group: 'Media',
    keywords: ['upload', 'movie'],
    run: () => triggerVideoUpload()
  },
  {
    id: 'math',
    label: 'Math',
    group: 'Media',
    keywords: ['formula', 'latex'],
    run: () => insertMath()
  }
]

const {
  slashMenu,
  closeSlashMenu,
  updateSlashMenu,
  handleSlashKeyDown,
  selectSlashCommand
} = useSlashCommands({
  getEditor: () => editor?.value || null,
  isReadonly: () => props.readonly,
  getCanvasElement: () => editorCanvasRef.value,
  getSlashCommands: slashCommands
})

updateSlashMenuImpl = updateSlashMenu
handleSlashKeyDownImpl = handleSlashKeyDown

const updateBubbleMenu = (instanceArg = null) => {
  const instance = instanceArg || editor?.value || null
  if (!instance || props.readonly) {
    closeBubbleMenu()
    return
  }

  const selection = instance.state?.selection
  if (!selection || selection.empty) {
    closeBubbleMenu()
    return
  }

  const canvasRect = editorCanvasRef.value?.getBoundingClientRect?.()
  if (!canvasRect) {
    closeBubbleMenu()
    return
  }

  const fromCoords = instance.view.coordsAtPos(selection.from)
  const toCoords = instance.view.coordsAtPos(selection.to)
  const centerX = (fromCoords.left + toCoords.right) / 2
  const anchorTop = Math.min(fromCoords.top, toCoords.top)

  bubbleMenuUi.value = {
    open: true,
    left: Math.max(8, Math.round(centerX - canvasRect.left - 120)),
    top: Math.max(8, Math.round(anchorTop - canvasRect.top - 44))
  }
}

updateBubbleMenuImpl = updateBubbleMenu

const onBlockHandleMenuClick = (event) => {
  if (props.readonly) {
    return
  }

  const sourceIndex = blockDragUi.value.sourceIndex
  if (sourceIndex < 0) {
    return
  }
  focusTopLevelBlockByIndex(sourceIndex)

  const targetRect = event?.currentTarget?.getBoundingClientRect?.()
  const canvasRect = editorCanvasRef.value?.getBoundingClientRect?.()
  const menuLeft = targetRect && canvasRect ? targetRect.left - canvasRect.left + 28 : 32
  const menuTop = targetRect && canvasRect ? targetRect.top - canvasRect.top + 24 : 40

  blockMenuUi.value = {
    open: !blockMenuUi.value.open,
    left: Math.max(8, Math.round(menuLeft)),
    top: Math.max(8, Math.round(menuTop)),
    sourceIndex
  }
}

const onBlockMenuAction = (action) => {
  if (props.readonly) {
    return
  }

  focusTopLevelBlockByIndex(blockMenuUi.value.sourceIndex)
  const runActionMap = {
    'insert-paragraph': (instance) => instance.chain().focus().setParagraph().run(),
    'insert-heading-1': (instance) => instance.chain().focus().setHeading({ level: 1 }).run(),
    'insert-heading-2': (instance) => instance.chain().focus().setHeading({ level: 2 }).run(),
    'insert-bullet': (instance) => instance.chain().focus().toggleBulletList().run(),
    'insert-number': (instance) => instance.chain().focus().toggleOrderedList().run(),
    'insert-task': (instance) => instance.chain().focus().toggleTaskList().run(),
    'insert-quote': (instance) => instance.chain().focus().toggleBlockquote().run(),
    'insert-code': (instance) => instance.chain().focus().toggleCodeBlock().run(),
    'insert-rule': (instance) => instance.chain().focus().setHorizontalRule().run(),
    'insert-table': (instance) =>
      instance.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    'turn-paragraph': (instance) => instance.chain().focus().setParagraph().run(),
    'turn-heading-1': (instance) => instance.chain().focus().setHeading({ level: 1 }).run(),
    'turn-heading-2': (instance) => instance.chain().focus().setHeading({ level: 2 }).run(),
    'turn-bullet': (instance) => instance.chain().focus().toggleBulletList().run(),
    'turn-number': (instance) => instance.chain().focus().toggleOrderedList().run(),
    'turn-task': (instance) => instance.chain().focus().toggleTaskList().run(),
    'turn-quote': (instance) => instance.chain().focus().toggleBlockquote().run(),
    'turn-code': (instance) => instance.chain().focus().toggleCodeBlock().run(),
    'align-left': (instance) => instance.chain().focus().setTextAlign('left').run(),
    'align-center': (instance) => instance.chain().focus().setTextAlign('center').run(),
    'align-right': (instance) => instance.chain().focus().setTextAlign('right').run(),
    'align-justify': (instance) => instance.chain().focus().setTextAlign('justify').run(),
    undo: (instance) => instance.chain().focus().undo().run(),
    redo: (instance) => instance.chain().focus().redo().run()
  }

  if (action === 'insert-callout') {
    insertCallout()
    closeBlockMenu()
    return
  }
  if (action === 'insert-image') {
    triggerImageUpload()
    closeBlockMenu()
    return
  }
  if (action === 'insert-video') {
    triggerVideoUpload()
    closeBlockMenu()
    return
  }
  if (action === 'insert-math') {
    insertMath()
    closeBlockMenu()
    return
  }
  if (action === 'duplicate-block') {
    duplicateOrDeleteTopLevelBlock('duplicate')
    closeBlockMenu()
    return
  }
  if (action === 'delete-block') {
    duplicateOrDeleteTopLevelBlock('delete')
    closeBlockMenu()
    return
  }
  if (action === 'reset-content') {
    const confirmed = window.confirm('Reset document content? This cannot be undone.')
    if (confirmed) {
      resetContent()
    }
    closeBlockMenu()
    return
  }

  runWithEditor((instance) => {
    const handler = runActionMap[action]
    return typeof handler === 'function' ? handler(instance) : false
  })
  closeBlockMenu()
}

// 暴露给父组件（App.vue）在 More 菜单中调用。
defineExpose({
  importMarkdown,
  exportMarkdown,
  selectRange,
  scrollToSelection,
  jumpToHeading,
  jumpToText,
  getVisibleRange,
  getVisibleContent,
  inspectTextNodes,
  focusComment
})

onBeforeUnmount(() => {
  // 卸载时必须清理所有监听和定时器，避免重复注册和内存泄漏。
  disposePersistence()
  endBlockDrag(false)
  closeBlockMenu()
  closeBubbleMenu()
  closeSlashMenu()
  window.removeEventListener('resize', handleViewportChange)
  window.removeEventListener('scroll', handleViewportChange, true)
  document.removeEventListener('click', handleDocumentClick)
})
</script>

<style scoped>
.editor-wrap {
  width: 100%;
  border-radius: 10px;
  position: relative;
  overflow: visible;
}

.editor-layout {
  position: relative;
}

.editor-main-column {
  min-width: 0;
}

:deep(.tiptap) {
  min-height: 520px;
  padding: 8px 0 20px 30px;
  text-align: left;
  line-height: 1.65;
  font-size: 16px;
  color: #37352f;
  outline: none;
}

:deep(.tiptap h1) {
  margin: 24px 0 12px;
  font-size: 2.5rem;
  line-height: 1.2;
}

:deep(.tiptap h2) {
  margin: 18px 0 10px;
  font-size: 1.75rem;
  line-height: 1.3;
}

:deep(.tiptap h3) {
  margin: 16px 0 8px;
  font-size: 1.35rem;
  line-height: 1.35;
}

:deep(.tiptap h4) {
  margin: 14px 0 8px;
  font-size: 1.15rem;
}

:deep(.tiptap h5) {
  margin: 12px 0 8px;
  font-size: 1rem;
}

:deep(.tiptap h6) {
  margin: 10px 0 8px;
  font-size: 0.92rem;
  color: #6d6b66;
}

:deep(.tiptap p) {
  margin: 8px 0;
}

:deep(.tiptap ul),
:deep(.tiptap ol) {
  padding-left: 1.4rem;
  margin: 10px 0;
}

:deep(.tiptap ul[data-type='taskList']) {
  list-style: none;
  padding-left: 0;
}

:deep(.tiptap ul[data-type='taskList'] > li),
:deep(.tiptap li[data-type='taskItem']) {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 6px 0;
}

:deep(.tiptap ul[data-type='taskList'] > li > label),
:deep(.tiptap li[data-type='taskItem'] > label) {
  display: inline-flex;
  align-items: center;
  margin-top: 2px;
}

:deep(.tiptap ul[data-type='taskList'] > li > label input[type='checkbox']),
:deep(.tiptap li[data-type='taskItem'] > label input[type='checkbox']) {
  margin: 0;
}

:deep(.tiptap ul[data-type='taskList'] > li > div),
:deep(.tiptap li[data-type='taskItem'] > div) {
  flex: 1 1 auto;
  min-width: 0;
}

:deep(.tiptap ul[data-type='taskList'] > li > div > p),
:deep(.tiptap li[data-type='taskItem'] > div > p) {
  margin: 0;
}

:deep(.tiptap ul[data-type='taskList'] > li > div > :last-child),
:deep(.tiptap li[data-type='taskItem'] > div > :last-child) {
  margin-bottom: 0;
}

:deep(.tiptap ul[data-type='taskList'] > li > div > ul[data-type='taskList']),
:deep(.tiptap li[data-type='taskItem'] ul[data-type='taskList']) {
  margin-top: 6px;
}

:deep(.tiptap blockquote) {
  margin: 12px 0;
  border-left: 3px solid #d8d8d5;
  padding: 2px 0 2px 12px;
  color: #585753;
}

:deep(.tiptap div[data-callout]) {
  margin: 12px 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #d5e5ff;
  background: #f3f8ff;
}

:deep(.tiptap div[data-callout]::before) {
  content: 'Info';
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  margin: 0 0 6px;
  border-radius: 999px;
  background: rgba(21, 88, 176, 0.12);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: #1558b0;
  line-height: 1;
}

:deep(.tiptap div[data-callout] > :first-child) {
  margin-top: 0;
}

:deep(.tiptap div[data-callout] > :last-child) {
  margin-bottom: 0;
}

:deep(.tiptap div[data-callout][data-callout-type='success']) {
  border-color: #cbe8da;
  background: #f2fbf5;
}

:deep(.tiptap div[data-callout][data-callout-type='success']::before) {
  content: 'Success';
  background: rgba(13, 108, 67, 0.14);
  color: #0d6c43;
}

:deep(.tiptap div[data-callout][data-callout-type='warning']) {
  border-color: #f2dd9a;
  background: #fff9e8;
}

:deep(.tiptap div[data-callout][data-callout-type='warning']::before) {
  content: 'Warning';
  background: rgba(139, 90, 0, 0.14);
  color: #8b5a00;
}

:deep(.tiptap div[data-callout][data-callout-type='danger']) {
  border-color: #f1c7c7;
  background: #fff4f4;
}

:deep(.tiptap div[data-callout][data-callout-type='danger']::before) {
  content: 'Danger';
  background: rgba(163, 58, 58, 0.14);
  color: #a33a3a;
}

:deep(.tiptap pre) {
  margin: 12px 0;
  padding: 12px;
  border-radius: 8px;
  background: #f4f4f2;
  overflow-x: auto;
}

:deep(.tiptap hr) {
  border: none;
  border-top: 1px solid #e6e6e3;
  margin: 20px 0;
}

:deep(.tiptap table) {
  border-collapse: collapse;
  margin: 14px 0;
  width: 100%;
}

:deep(.tiptap table td),
:deep(.tiptap table th) {
  border: 1px solid #d8d8d5;
  padding: 8px;
  vertical-align: top;
}

:deep(.tiptap table th) {
  background: #f7f7f5;
  font-weight: 600;
}

:deep(.tiptap img) {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  display: block;
  margin: 14px 0;
}

:deep(.tiptap video[data-local-video]) {
  max-width: 100%;
  width: 100%;
  border-radius: 10px;
  background: #111;
  margin: 14px 0;
}

:deep(.tiptap span[data-type="inlineMath"]) {
  background: #f7f7f5;
  border: 1px solid #e6e6e3;
  border-radius: 6px;
  padding: 2px 6px;
}

:deep(.tiptap span[data-comment-id]) {
  background: rgba(255, 234, 167, 0.62);
  border-bottom: 2px solid rgba(191, 137, 0, 0.62);
  border-radius: 3px;
  padding: 0 1px;
}

.media-input {
  display: none;
}
</style>
