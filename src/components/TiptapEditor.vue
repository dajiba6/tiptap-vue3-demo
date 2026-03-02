<template>
  <div :class="['editor-wrap', `theme-${theme}`, { readonly: readonly }]">
    <div v-if="editor" :class="['toolbar', { readonly: readonly }]">
      <div class="toolbar-group">
        <span class="toolbar-label">Text</span>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('paragraph') }"
          @click="editor.chain().focus().setParagraph().run()"
        >
          P
        </button>
        <button
          v-for="level in headingLevels"
          :key="level"
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('heading', { level }) }"
          @click="editor.chain().focus().toggleHeading({ level }).run()"
        >
          H{{ level }}
        </button>
        <span class="toolbar-divider"></span>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('bold') }"
          @click="editor.chain().focus().toggleBold().run()"
        >
          B
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('italic') }"
          @click="editor.chain().focus().toggleItalic().run()"
        >
          I
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('underline') }"
          @click="editor.chain().focus().toggleUnderline().run()"
        >
          U
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('strike') }"
          @click="editor.chain().focus().toggleStrike().run()"
        >
          S
        </button>
      </div>

      <div class="toolbar-group">
        <span class="toolbar-label">Block</span>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('bulletList') }"
          @click="editor.chain().focus().toggleBulletList().run()"
        >
          Bullet
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('orderedList') }"
          @click="editor.chain().focus().toggleOrderedList().run()"
        >
          Number
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('taskList') }"
          @click="editor.chain().focus().toggleTaskList().run()"
        >
          Task
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('blockquote') }"
          @click="editor.chain().focus().toggleBlockquote().run()"
        >
          Quote
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('codeBlock') }"
          @click="editor.chain().focus().toggleCodeBlock().run()"
        >
          Code
        </button>
        <button type="button" :disabled="readonly" @click="editor.chain().focus().setHorizontalRule().run()">
          Rule
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('callout') }"
          @click="insertCallout"
        >
          Callout
        </button>
      </div>

      <div class="toolbar-group">
        <span class="toolbar-label">Link</span>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('link') }"
          @click="setLink"
        >
          Set
        </button>
        <button
          type="button"
          :disabled="readonly || !editor.isActive('link')"
          @click="editor.chain().focus().unsetLink().run()"
        >
          Unset
        </button>
      </div>

      <div class="toolbar-group">
        <span class="toolbar-label">Align</span>
        <button
          v-for="align in alignments"
          :key="align"
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive({ textAlign: align }) }"
          @click="editor.chain().focus().setTextAlign(align).run()"
        >
          {{ align }}
        </button>
      </div>

      <div class="toolbar-group">
        <span class="toolbar-label">Mark</span>
        <button
          v-for="color in textColors"
          :key="color.value"
          type="button"
          :disabled="readonly"
          class="swatch"
          :class="{ active: editor.isActive('textStyle', { color: color.value }) }"
          :title="`Text ${color.label}`"
          :aria-label="`Set text color ${color.label}`"
          @click="editor.chain().focus().setColor(color.value).run()"
        >
          <span :style="{ backgroundColor: color.value }"></span>
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('highlight') }"
          @click="editor.chain().focus().toggleHighlight({ color: highlightColor }).run()"
        >
          Highlight
        </button>
        <button
          type="button"
          :disabled="readonly"
          :class="{ active: editor.isActive('comment') }"
          @click="addComment"
        >
          Comment
        </button>
        <button
          type="button"
          :disabled="readonly"
          @click="editor.chain().focus().unsetColor().unsetHighlight().run()"
        >
          Clear
        </button>
      </div>

      <div class="toolbar-group">
        <span class="toolbar-label">Table</span>
        <button
          type="button"
          :disabled="readonly"
          @click="editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()"
        >
          Insert
        </button>
      </div>

      <div class="toolbar-group">
        <span class="toolbar-label">Media</span>
        <button type="button" :disabled="readonly" @click="triggerImageUpload">Image</button>
        <button type="button" :disabled="readonly" @click="triggerVideoUpload">Video</button>
        <button type="button" :disabled="readonly" @click="insertMath">Math</button>
      </div>

      <div class="toolbar-group toolbar-group-history">
        <span class="toolbar-label">History</span>
        <button
          type="button"
          :disabled="readonly || !editor.can().chain().focus().undo().run()"
          @click="editor.chain().focus().undo().run()"
        >
          Undo
        </button>
        <button
          type="button"
          :disabled="readonly || !editor.can().chain().focus().redo().run()"
          @click="editor.chain().focus().redo().run()"
        >
          Redo
        </button>
        <button type="button" :disabled="readonly" class="danger" @click="resetContent">Reset</button>
      </div>
    </div>

    <div class="editor-layout">
      <div class="editor-main-column">
        <div
          ref="editorCanvasRef"
          :class="[
            'editor-canvas',
            { 'block-dragging': blockDragUi.dragging },
            { 'table-active': tableUi.visible, 'table-menu-open': tableUi.rowMenuOpen || tableUi.colMenuOpen }
          ]"
        >
          <editor-content :editor="editor" class="editor-content" />

          <template v-if="editor && blockDragUi.visible && !readonly">
            <button
              type="button"
              class="block-drag-handle"
              :class="{ dragging: blockDragUi.dragging }"
              :style="{ top: `${blockDragUi.handleTop}px`, left: `${blockDragUi.handleLeft}px` }"
              aria-label="Drag block"
              @mousedown="onBlockHandleMouseDown"
            >
              ⋮⋮
            </button>
          </template>

          <div
            v-if="editor && blockDragUi.dragging"
            class="block-drop-indicator"
            :style="{ top: `${blockDragUi.indicatorTop}px` }"
          ></div>

          <template v-if="editor && tableUi.visible && !readonly">
            <button
              type="button"
              class="table-axis-handle row"
              :style="{ top: `${tableUi.rowHandleTop}px`, left: `${tableUi.rowHandleLeft}px` }"
              aria-label="Row options"
              @click="toggleTableAxisMenu('row')"
            ></button>

            <div
              v-if="tableUi.rowMenuOpen"
              class="table-axis-menu row"
              :style="{ top: `${tableUi.rowMenuTop}px`, left: `${tableUi.rowMenuLeft}px` }"
            >
              <button type="button" @click="runTableAction('addRowBefore')">Insert row above</button>
              <button type="button" @click="runTableAction('addRowAfter')">Insert row below</button>
              <button type="button" class="danger" @click="runTableAction('deleteRow')">Delete row</button>
            </div>

            <button
              type="button"
              class="table-axis-handle col"
              :style="{ top: `${tableUi.colHandleTop}px`, left: `${tableUi.colHandleLeft}px` }"
              aria-label="Column options"
              @click="toggleTableAxisMenu('col')"
            ></button>

            <div
              v-if="tableUi.colMenuOpen"
              class="table-axis-menu col"
              :style="{ top: `${tableUi.colMenuTop}px`, left: `${tableUi.colMenuLeft}px` }"
            >
              <button type="button" @click="runTableAction('addColumnBefore')">Insert column left</button>
              <button type="button" @click="runTableAction('addColumnAfter')">Insert column right</button>
              <button type="button" class="danger" @click="runTableAction('deleteColumn')">Delete column</button>
            </div>

            <button
              type="button"
              class="table-edge-plus right"
              :style="{ top: `${tableUi.rightTop}px`, left: `${tableUi.rightLeft}px` }"
              aria-label="Add column"
              @click="runTableAction('addColumnAfter')"
            >
              +
            </button>

            <button
              type="button"
              class="table-edge-plus bottom"
              :style="{ top: `${tableUi.bottomTop}px`, left: `${tableUi.bottomLeft}px` }"
              aria-label="Add row"
              @click="runTableAction('addRowAfter')"
            >
              +
            </button>
          </template>
        </div>

        <div v-if="editor" class="editor-footer">
          <span>Characters: {{ editorMetrics.characters }}</span>
          <span>Words: {{ editorMetrics.words }}</span>
          <span>{{ readonly ? 'Readonly mode' : 'Editing mode' }}</span>
        </div>
      </div>

      <aside v-if="editor" class="comment-sidebar">
        <div class="comment-panel">
          <div class="comment-panel-header">
            <span>Comments · {{ commentItems.length }}</span>
          </div>
          <p v-if="commentItems.length === 0" class="comment-panel-empty">No comments yet</p>
          <ul v-else class="comment-list">
            <li
              v-for="comment in commentItems"
              :key="comment.id"
              :class="['comment-item', { active: activeCommentId === comment.id }]"
            >
              <button type="button" class="comment-main" @click="focusComment(comment.id)">
                <span class="comment-text">{{ comment.text || 'Untitled comment' }}</span>
                <span class="comment-snippet">{{ comment.snippet || '(empty selection)' }}</span>
              </button>
              <button
                type="button"
                class="comment-remove"
                :disabled="readonly"
                @click="removeComment(comment.id)"
              >
                Remove
              </button>
            </li>
          </ul>
        </div>
      </aside>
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
import { useEditor, EditorContent } from '@tiptap/vue-3'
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
import { detectMarkdownDowngrade } from './editor/markdownUtils'
import {
  hydrateDocumentMediaSources,
  normalizeDocumentForStorage,
  normalizeMediaResolverResult,
  normalizeMediaUploadResult
} from './editor/mediaDocumentUtils'
import {
  collectCommentItemsFromDoc,
  COMMENT_MARK_NAME,
  generateCommentId,
  normalizeCommentText
} from './editor/commentUtils'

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
const normalizeCalloutType = (value) => {
  const type = String(value || '')
    .trim()
    .toLowerCase()
  return CALLOUT_TYPES.includes(type) ? type : 'info'
}

// ===== 组件运行态（UI + 交互控制）=====
const editorCanvasRef = ref(null)
const imageInputRef = ref(null)
const videoInputRef = ref(null)
// 表格浮层相关定位数据（行/列按钮与菜单）。
const tableUi = ref({
  visible: false,
  rowHandleTop: 0,
  rowHandleLeft: 0,
  colHandleTop: 0,
  colHandleLeft: 0,
  rowMenuTop: 0,
  rowMenuLeft: 0,
  colMenuTop: 0,
  colMenuLeft: 0,
  rowMenuOpen: false,
  colMenuOpen: false,
  rightTop: 0,
  rightLeft: 0,
  bottomTop: 0,
  bottomLeft: 0
})

// 块拖拽相关状态（手柄、指示线、源/目标索引）。
const blockDragUi = ref({
  visible: false,
  dragging: false,
  sourceIndex: -1,
  targetInsertionIndex: -1,
  handleTop: 0,
  handleLeft: -26,
  indicatorTop: 0
})

const editorMetrics = ref({
  characters: 0,
  words: 0
})
// 评论侧栏数据和当前激活评论。
const commentItems = ref([])
const activeCommentId = ref('')

// autosave 去抖定时器。
let persistTimer = null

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

// 从编辑器文档中提取评论列表，供侧栏渲染。
const collectCommentItems = (instance) => collectCommentItemsFromDoc(instance?.state?.doc)

// 每次更新后刷新侧栏列表，避免侧栏展示和正文 mark 脱节。
const refreshCommentItems = (instance) => {
  const items = collectCommentItems(instance)
  commentItems.value = items
  if (!items.some((item) => item.id === activeCommentId.value)) {
    activeCommentId.value = ''
  }
}

// 监听选区变化，自动高亮当前选中的评论项。
const syncActiveCommentFromSelection = (instance) => {
  if (!instance) {
    return
  }

  const attrs = instance.getAttributes(COMMENT_MARK_NAME)
  const commentId = String(attrs?.commentId || '').trim()

  if (commentId && commentItems.value.some((item) => item.id === commentId)) {
    activeCommentId.value = commentId
    return
  }

  if (!instance.isActive(COMMENT_MARK_NAME)) {
    activeCommentId.value = ''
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

// 初始化内容来源优先级: 外部传入 > 本地草稿 > 内置默认文档。
const resolveInitialDocument = () => {
  try {
    if (props.initialContent !== null) {
      if (props.contentType === 'markdown' && typeof props.initialContent === 'string') {
        notifySaveState('ready', 'Loaded initial markdown')
        return { content: props.initialContent, contentType: 'markdown' }
      }

      if (props.contentType === 'json' && typeof props.initialContent === 'object') {
        notifySaveState('ready', 'Loaded initial JSON')
        return { content: props.initialContent, contentType: 'json' }
      }
    }

    const savedRaw = localStorage.getItem(STORAGE_KEY)
    if (!savedRaw) {
      notifySaveState('ready', 'Ready')
      return { content: defaultContent, contentType: 'json' }
    }

    const parsed = JSON.parse(savedRaw)
    if (parsed && parsed.type === 'doc') {
      notifySaveState('saved', 'Recovered local draft')
      return { content: parsed, contentType: 'json' }
    }
  } catch (error) {
    notifySaveState('error', 'Invalid local draft, loaded default')
  }

  notifySaveState('ready', 'Ready')
  return { content: defaultContent, contentType: 'json' }
}

// ===== 表格浮层控制 =====
const hideTableControls = () => {
  tableUi.value.visible = false
  tableUi.value.rowMenuOpen = false
  tableUi.value.colMenuOpen = false
}

const closeTableAxisMenus = () => {
  tableUi.value.rowMenuOpen = false
  tableUi.value.colMenuOpen = false
}

// 获取 tiptap 实际可编辑根节点，用于所有 DOM 定位计算。
const getEditorRootElement = () => {
  const canvasElement = editorCanvasRef.value
  if (!canvasElement) {
    return null
  }
  return canvasElement.querySelector('.tiptap')
}

const isScrollableElement = (element) => {
  if (!element || typeof window === 'undefined') {
    return false
  }
  const style = window.getComputedStyle(element)
  const overflowY = style?.overflowY || ''
  return /(auto|scroll|overlay)/.test(overflowY) && element.scrollHeight > element.clientHeight + 1
}

const getScrollContainer = () => {
  let current = editorCanvasRef.value?.parentElement || null
  while (current) {
    if (isScrollableElement(current)) {
      return current
    }
    current = current.parentElement
  }
  return window
}

const smoothScrollToEditorPosition = (instance, position, options = {}) => {
  if (!instance?.view || !Number.isInteger(position) || position < 0) {
    return false
  }

  const docMaxPosition = getDocMaxPosition(instance)
  if (docMaxPosition === null) {
    return false
  }
  const safePosition = Math.max(0, Math.min(position, docMaxPosition))

  let coords = null
  try {
    coords = instance.view.coordsAtPos(safePosition)
  } catch (error) {
    return false
  }
  if (!coords) {
    return false
  }

  const behavior = options.behavior === 'auto' ? 'auto' : 'smooth'
  const block = options.block === 'start' ? 'start' : options.block === 'end' ? 'end' : 'center'
  const offset = Number.isFinite(Number(options.offset)) ? Number(options.offset) : 120
  const scrollContainer = getScrollContainer()

  if (scrollContainer === window) {
    const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 0
    let targetTop = window.scrollY + coords.top - offset
    if (block === 'center') {
      targetTop = window.scrollY + coords.top - viewportHeight / 2
    } else if (block === 'end') {
      targetTop = window.scrollY + coords.bottom - viewportHeight + offset
    }
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior
    })
    return true
  }

  const containerRect = scrollContainer.getBoundingClientRect()
  const relativeTop = coords.top - containerRect.top + scrollContainer.scrollTop
  const relativeBottom = coords.bottom - containerRect.top + scrollContainer.scrollTop
  let targetTop = relativeTop - offset

  if (block === 'center') {
    targetTop = relativeTop - scrollContainer.clientHeight / 2
  } else if (block === 'end') {
    targetTop = relativeBottom - scrollContainer.clientHeight + offset
  }

  scrollContainer.scrollTo({
    top: Math.max(0, targetTop),
    behavior
  })
  return true
}

// 仅取顶层 block（用于块拖拽排序，避免嵌套列表误算）。
const getTopLevelBlocks = () => {
  const editorRoot = getEditorRootElement()
  if (!editorRoot) {
    return []
  }
  return Array.from(editorRoot.children).filter(
    (childElement) => childElement.nodeType === window.Node.ELEMENT_NODE
  )
}

// ===== 块拖拽（顶层 block 重排）=====
const hideBlockHandle = () => {
  if (blockDragUi.value.dragging) {
    return
  }
  blockDragUi.value.visible = false
  blockDragUi.value.sourceIndex = -1
}

const setBlockHandleByIndex = (blockIndex) => {
  const blockElements = getTopLevelBlocks()
  const blockElement = blockElements[blockIndex]
  const canvasElement = editorCanvasRef.value

  if (!blockElement || !canvasElement) {
    hideBlockHandle()
    return
  }

  const canvasRect = canvasElement.getBoundingClientRect()
  const blockRect = blockElement.getBoundingClientRect()

  blockDragUi.value.visible = true
  blockDragUi.value.sourceIndex = blockIndex
  blockDragUi.value.handleTop = blockRect.top - canvasRect.top + blockRect.height / 2 - 11
  blockDragUi.value.handleLeft = 4
}

const findTopLevelBlockByTarget = (target) => {
  const editorRoot = getEditorRootElement()
  if (!editorRoot || !target) {
    return null
  }

  const elementTarget =
    target.nodeType === window.Node.TEXT_NODE ? target.parentElement : target

  if (!elementTarget || typeof elementTarget.closest !== 'function') {
    return null
  }

  let current = elementTarget
  while (current && current !== editorRoot) {
    if (current.parentElement === editorRoot) {
      return current
    }
    current = current.parentElement
  }

  return null
}

const moveTopLevelBlock = (fromIndex, toIndex) => {
  if (!editor.value) {
    return false
  }

  const currentDoc = editor.value.getJSON()
  if (!Array.isArray(currentDoc.content) || currentDoc.content.length <= 1) {
    return false
  }

  const totalBlocks = currentDoc.content.length
  const boundedFrom = Math.max(0, Math.min(fromIndex, totalBlocks - 1))
  const boundedTo = Math.max(0, Math.min(toIndex, totalBlocks - 1))

  if (boundedFrom === boundedTo) {
    return false
  }

  // 直接重排 doc.content，再 setContent 回写。
  const nextContent = [...currentDoc.content]
  const [movedNode] = nextContent.splice(boundedFrom, 1)
  if (!movedNode) {
    return false
  }
  nextContent.splice(boundedTo, 0, movedNode)

  editor.value.commands.setContent(
    {
      ...currentDoc,
      content: nextContent
    },
    false
  )
  persistContent(editor.value)
  return true
}

// 根据“插入点索引”计算拖拽指示线的纵向位置。
const updateBlockDropIndicator = (insertionIndex) => {
  const blockElements = getTopLevelBlocks()
  const canvasElement = editorCanvasRef.value

  if (!canvasElement || blockElements.length === 0) {
    return
  }

  const canvasRect = canvasElement.getBoundingClientRect()
  const safeInsertion = Math.max(0, Math.min(insertionIndex, blockElements.length))

  let indicatorTop = 0
  if (safeInsertion === 0) {
    indicatorTop = blockElements[0].getBoundingClientRect().top - canvasRect.top
  } else if (safeInsertion >= blockElements.length) {
    indicatorTop =
      blockElements[blockElements.length - 1].getBoundingClientRect().bottom - canvasRect.top
  } else {
    indicatorTop = blockElements[safeInsertion].getBoundingClientRect().top - canvasRect.top
  }

  blockDragUi.value.indicatorTop = indicatorTop
  blockDragUi.value.targetInsertionIndex = safeInsertion
}

// 通过鼠标 Y 坐标推断插入点索引。
const getInsertionIndexByPointer = (clientY) => {
  const blockElements = getTopLevelBlocks()
  if (blockElements.length === 0) {
    return -1
  }

  for (let index = 0; index < blockElements.length; index += 1) {
    const rect = blockElements[index].getBoundingClientRect()
    if (clientY < rect.top + rect.height / 2) {
      return index
    }
  }

  return blockElements.length
}

const onBlockDragMouseMove = (event) => {
  if (!blockDragUi.value.dragging) {
    return
  }
  const insertionIndex = getInsertionIndexByPointer(event.clientY)
  if (insertionIndex >= 0) {
    updateBlockDropIndicator(insertionIndex)
  }
}

// 结束拖拽: 负责清理事件与最终落位。
const endBlockDrag = (applyMove = true) => {
  if (!blockDragUi.value.dragging) {
    return
  }

  document.removeEventListener('mousemove', onBlockDragMouseMove)
  document.removeEventListener('mouseup', onBlockDragMouseUp)
  document.body.classList.remove('is-block-dragging')

  const fromIndex = blockDragUi.value.sourceIndex
  const insertionIndex = blockDragUi.value.targetInsertionIndex
  blockDragUi.value.dragging = false

  if (applyMove && fromIndex >= 0 && insertionIndex >= 0) {
    let targetIndex = insertionIndex
    if (targetIndex > fromIndex) {
      targetIndex -= 1
    }
    const moved = moveTopLevelBlock(fromIndex, targetIndex)
    if (moved) {
      notifySaveState('saved', 'Block moved')
      nextTick(() => setBlockHandleByIndex(targetIndex))
      return
    }
  }

  hideBlockHandle()
}

function onBlockDragMouseUp() {
  endBlockDrag(true)
}

// 拖拽开始: 仅允许左键，readonly 下禁用。
const onBlockHandleMouseDown = (event) => {
  if (props.readonly || !editor.value || event.button !== 0) {
    return
  }

  event.preventDefault()
  event.stopPropagation()

  const blockElements = getTopLevelBlocks()
  const sourceIndex = blockDragUi.value.sourceIndex
  if (sourceIndex < 0 || sourceIndex >= blockElements.length) {
    return
  }

  blockDragUi.value.dragging = true
  blockDragUi.value.targetInsertionIndex = sourceIndex
  updateBlockDropIndicator(sourceIndex)
  document.body.classList.add('is-block-dragging')
  document.addEventListener('mousemove', onBlockDragMouseMove)
  document.addEventListener('mouseup', onBlockDragMouseUp)
}

const handleEditorCanvasMouseMove = (event) => {
  if (props.readonly || blockDragUi.value.dragging) {
    return
  }

  if (event.target?.closest?.('.block-drag-handle')) {
    return
  }

  const blockElement = findTopLevelBlockByTarget(event.target)
  if (!blockElement) {
    // 鼠标仍在画布内时保持手柄，避免跨文本节点出现闪烁。
    return
  }

  const blockElements = getTopLevelBlocks()
  const blockIndex = blockElements.indexOf(blockElement)
  if (blockIndex === -1) {
    hideBlockHandle()
    return
  }

  setBlockHandleByIndex(blockIndex)
}

const handleEditorCanvasMouseLeave = () => {
  hideBlockHandle()
}

// 当前选区所在单元格定位（表格浮层锚点）。
const findActiveCellElement = (instance) => {
  if (!instance || !instance.isActive('table')) {
    return null
  }

  const pos = instance.state.selection.from
  const domAtPos = instance.view.domAtPos(pos)
  const rawNode = domAtPos.node
  const elementNode = rawNode?.nodeType === window.Node.TEXT_NODE ? rawNode.parentElement : rawNode

  if (!elementNode || typeof elementNode.closest !== 'function') {
    return null
  }

  const cell = elementNode.closest('td,th')
  return cell || null
}

const findActiveTableElement = (instance) => {
  const cell = findActiveCellElement(instance)
  if (!cell) {
    return null
  }

  if (typeof cell.closest !== 'function') {
    return null
  }

  const table = cell.closest('table')
  if (!table) {
    return null
  }

  return table
}

// 根据当前选中单元格动态计算表格浮层坐标。
const updateTableControls = (instance) => {
  if (!instance || props.readonly || !editorCanvasRef.value) {
    hideTableControls()
    return
  }

  const tableElement = findActiveTableElement(instance)
  const activeCell = findActiveCellElement(instance)

  if (!tableElement || !activeCell) {
    hideTableControls()
    return
  }

  const activeRow = activeCell.parentElement
  const activeRowIndex = activeRow ? activeRow.rowIndex : -1
  const activeColIndex = activeCell.cellIndex

  if (activeRowIndex < 0 || activeColIndex < 0) {
    hideTableControls()
    return
  }

  const activeColCell = tableElement.rows?.[0]?.cells?.[activeColIndex] || activeCell

  if (!activeColCell) {
    hideTableControls()
    return
  }

  const canvasRect = editorCanvasRef.value.getBoundingClientRect()
  const tableRect = tableElement.getBoundingClientRect()
  const rowRect = activeRow.getBoundingClientRect()
  const colRect = activeColCell.getBoundingClientRect()

  if (!tableRect.width || !tableRect.height) {
    hideTableControls()
    return
  }

  const previousRowMenuOpen = tableUi.value.rowMenuOpen
  const previousColMenuOpen = tableUi.value.colMenuOpen
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
  const canvasWidth = canvasRect.width
  const canvasHeight = canvasRect.height
  const rowMenuWidth = 164
  const colMenuWidth = 168

  tableUi.value = {
    visible: true,
    rowHandleTop: clamp(rowRect.top - canvasRect.top + rowRect.height / 2 - 9, 4, canvasHeight - 24),
    rowHandleLeft: clamp(tableRect.left - canvasRect.left - 4, 2, canvasWidth - 10),
    colHandleTop: clamp(tableRect.top - canvasRect.top - 4, 2, canvasHeight - 10),
    colHandleLeft: clamp(colRect.left - canvasRect.left + colRect.width / 2 - 9, 4, canvasWidth - 24),
    rowMenuTop: clamp(rowRect.top - canvasRect.top + rowRect.height / 2 - 50, 4, canvasHeight - 120),
    rowMenuLeft: clamp(tableRect.left - canvasRect.left - 178, 4, canvasWidth - rowMenuWidth),
    colMenuTop: clamp(tableRect.top - canvasRect.top + 14, 4, canvasHeight - 120),
    colMenuLeft: clamp(colRect.left - canvasRect.left + colRect.width / 2 + 18, 4, canvasWidth - colMenuWidth),
    rowMenuOpen: previousRowMenuOpen,
    colMenuOpen: previousColMenuOpen,
    rightTop: clamp(tableRect.top - canvasRect.top + tableRect.height / 2 - 8, 4, canvasHeight - 20),
    rightLeft: clamp(tableRect.right - canvasRect.left + 8, 4, canvasWidth - 20),
    bottomTop: clamp(tableRect.bottom - canvasRect.top + 8, 4, canvasHeight - 20),
    bottomLeft: clamp(tableRect.left - canvasRect.left + tableRect.width / 2 - 8, 4, canvasWidth - 20)
  }
}

const toggleTableAxisMenu = (axis) => {
  if (axis === 'row') {
    tableUi.value.rowMenuOpen = !tableUi.value.rowMenuOpen
    tableUi.value.colMenuOpen = false
    return
  }

  tableUi.value.colMenuOpen = !tableUi.value.colMenuOpen
  tableUi.value.rowMenuOpen = false
}

// 统一持久化入口:
// 1) 归一化 JSON
// 2) 写入 localStorage
// 3) 刷新统计与对外事件
const persistContent = (instance) => {
  try {
    const serializableJson = normalizeDocumentForStorage(instance.getJSON())
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializableJson))
    updateMetrics(instance)
    notifyChange(instance)
    notifySaveState('saved', `Saved ${new Date().toLocaleTimeString()}`)
  } catch (error) {
    const isQuota =
      error?.name === 'QuotaExceededError' ||
      error?.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    notifySaveState('error', isQuota ? 'Storage full, media too large' : 'Save failed')
  }
}

// fallback 上传策略: 无远端上传器时用 dataURL 本地兜底。
const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('read-failed'))
    reader.readAsDataURL(file)
  })

// 首次加载/导入后回填媒体可访问 URL。
const hydrateEditorMediaSources = async (instance) => {
  if (!instance || typeof props.mediaResolver !== 'function') {
    return
  }

  const hydratedResult = await hydrateDocumentMediaSources(instance.getJSON(), {
    mediaResolver: props.mediaResolver,
    onResolveError: ({ mediaType }) => {
      notifyMediaUpload({
        type: mediaType,
        status: 'error',
        name: '',
        message: 'Media resolve failed'
      })
    }
  })
  if (hydratedResult.changed) {
    instance.commands.setContent(hydratedResult.node)
  }
}

// 输入期间去抖保存，降低频繁 setItem 带来的卡顿。
const schedulePersist = (instance) => {
  notifySaveState('saving', 'Saving...')
  clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    persistContent(instance)
    updateTableControls(instance)
  }, 260)
}

const initialDocument = resolveInitialDocument()

// 编辑器生命周期:
// - onCreate: 初始化统计、持久化、媒体回填
// - onUpdate: 去抖保存 + 评论侧栏同步
// - onSelectionUpdate: 表格浮层和评论激活态同步
const editor = useEditor({
  content: initialDocument.content,
  contentType: initialDocument.contentType,
  editable: !props.readonly,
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
    nextTick(async () => {
      await hydrateEditorMediaSources(instance)
      updateTableControls(instance)
      refreshCommentItems(instance)
    })
  },
  onUpdate: ({ editor: instance }) => {
    updateMetrics(instance)
    refreshCommentItems(instance)
    syncActiveCommentFromSelection(instance)
    schedulePersist(instance)
  },
  onSelectionUpdate: ({ editor: instance }) => {
    updateTableControls(instance)
    syncActiveCommentFromSelection(instance)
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
  }
}

// 点击正文中的评论高亮片段时，同步右侧评论激活态。
const handleEditorCanvasClick = (event) => {
  const targetElement = event.target?.closest?.('span[data-comment-id]')
  if (!targetElement) {
    return
  }
  const commentId = String(targetElement.getAttribute('data-comment-id') || '').trim()
  if (commentId) {
    activeCommentId.value = commentId
  }
}

// 点击画布外区域时关闭表格菜单，避免悬浮菜单残留。
const handleDocumentClick = (event) => {
  if (!editorCanvasRef.value || !tableUi.value.visible) {
    return
  }

  if (!editorCanvasRef.value.contains(event.target)) {
    closeTableAxisMenus()
    return
  }

  const clickedMenuButton = event.target.closest('.table-axis-handle,.table-axis-menu')
  if (!clickedMenuButton) {
    closeTableAxisMenus()
  }
}

onMounted(() => {
  // 统一挂载窗口级与画布级监听。
  window.addEventListener('resize', handleViewportChange)
  window.addEventListener('scroll', handleViewportChange, true)
  document.addEventListener('click', handleDocumentClick)
  nextTick(() => {
    if (editorCanvasRef.value) {
      editorCanvasRef.value.addEventListener('mousemove', handleEditorCanvasMouseMove)
      editorCanvasRef.value.addEventListener('mouseleave', handleEditorCanvasMouseLeave)
      editorCanvasRef.value.addEventListener('click', handleEditorCanvasClick)
    }
  })
})

// 链接输入规整:
// - 空值清空链接
// - 无协议时补 https://
const normalizeUrl = (rawUrl) => {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return ''
  }
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
    return trimmed
  }
  return `https://${trimmed}`
}

const setLink = () => {
  if (!editor.value || props.readonly) {
    return
  }

  const previousUrl = editor.value.getAttributes('link').href || ''
  const input = window.prompt('Link URL', previousUrl || 'https://')
  if (input === null) {
    return
  }

  const normalized = normalizeUrl(input)
  if (!normalized) {
    editor.value.chain().focus().unsetLink().run()
    return
  }

  editor.value.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run()
}

const triggerImageUpload = () => {
  if (props.readonly) {
    return
  }
  imageInputRef.value?.click()
}

const triggerVideoUpload = () => {
  if (props.readonly) {
    return
  }
  videoInputRef.value?.click()
}

// 上传抽象层:
// - 优先走外部 mediaUploader/mediaResolver
// - 无外部能力时回退 dataURL
const uploadMedia = async (file, mediaType) => {
  if (typeof props.mediaUploader === 'function') {
    const rawUploadResult = await props.mediaUploader(file, { type: mediaType })
    const uploadResult = normalizeMediaUploadResult(rawUploadResult)

    if (!uploadResult.sourceRef && !uploadResult.displayUrl) {
      throw new Error('upload-missing-reference')
    }

    let displayUrl = uploadResult.displayUrl || uploadResult.sourceRef
    const sourceRef = uploadResult.sourceRef || displayUrl

    if (
      typeof props.mediaResolver === 'function' &&
      sourceRef &&
      (!displayUrl || displayUrl === sourceRef)
    ) {
      const resolved = await props.mediaResolver(sourceRef, { type: mediaType })
      const resolvedUrl = normalizeMediaResolverResult(resolved)
      if (resolvedUrl) {
        displayUrl = resolvedUrl
      }
    }

    return {
      sourceRef,
      displayUrl: displayUrl || sourceRef
    }
  }

  const dataUrl = await readFileAsDataUrl(file)
  return {
    sourceRef: dataUrl,
    displayUrl: dataUrl
  }
}

// 图片选择后: 校验大小 -> 上传 -> 插入 -> 保存 -> 回调状态。
const onImagePicked = async (event) => {
  if (!editor.value || props.readonly) {
    return
  }

  const file = event.target?.files?.[0]
  if (!file) {
    return
  }

  notifyMediaUpload({ type: 'image', status: 'uploading', name: file.name })
  try {
    if (file.size > imageMaxBytes.value) {
      throw new Error('image-too-large')
    }

    const uploadResult = await uploadMedia(file, 'image')
    editor.value
      .chain()
      .focus()
      .setImage({
        src: uploadResult.displayUrl,
        sourceRef: uploadResult.sourceRef,
        alt: file.name,
        title: file.name
      })
      .run()
    persistContent(editor.value)
    notifyMediaUpload({ type: 'image', status: 'success', name: file.name })
  } catch (error) {
    notifyMediaUpload({
      type: 'image',
      status: 'error',
      name: file.name,
      message:
        error?.message === 'image-too-large'
          ? `Image exceeds ${props.imageMaxMb}MB limit`
          : error?.message === 'upload-missing-reference'
            ? 'Image upload response has no usable URL/reference'
          : 'Image upload failed'
    })
  } finally {
    event.target.value = ''
  }
}

// 视频选择后: 校验大小 -> 上传 -> 插入 -> 保存 -> 回调状态。
const onVideoPicked = async (event) => {
  if (!editor.value || props.readonly) {
    return
  }

  const file = event.target?.files?.[0]
  if (!file) {
    return
  }

  notifyMediaUpload({ type: 'video', status: 'uploading', name: file.name })
  try {
    if (file.size > videoMaxBytes.value) {
      throw new Error('video-too-large')
    }

    const uploadResult = await uploadMedia(file, 'video')
    editor.value
      .chain()
      .focus()
      .setLocalVideo({
        src: uploadResult.displayUrl,
        sourceRef: uploadResult.sourceRef,
        title: file.name,
        mime: file.type || ''
      })
      .run()
    persistContent(editor.value)
    notifyMediaUpload({ type: 'video', status: 'success', name: file.name })
  } catch (error) {
    notifyMediaUpload({
      type: 'video',
      status: 'error',
      name: file.name,
      message:
        error?.message === 'video-too-large'
          ? `Video exceeds ${props.videoMaxMb}MB limit`
          : error?.message === 'upload-missing-reference'
            ? 'Video upload response has no usable URL/reference'
          : 'Video upload failed'
    })
  } finally {
    event.target.value = ''
  }
}

const insertMath = () => {
  if (!editor.value || props.readonly) {
    return
  }

  const input = window.prompt('Math formula (LaTeX)', '\\frac{a^2+b^2}{c^2}')
  if (input === null) {
    return
  }

  const latex = input.trim()
  if (!latex) {
    return
  }

  editor.value
    .chain()
    .focus()
    .insertContent({
      type: 'inlineMath',
      attrs: {
        latex,
        evaluate: 'no',
        display: 'yes'
      }
    })
    .insertContent({ type: 'paragraph' })
    .run()
}

// Callout 插入策略:
// - 当前选区已在 callout 中: 仅更新 type
// - 否则插入新节点并追加一个空段落
const insertCallout = () => {
  if (!editor.value || props.readonly) {
    return
  }

  const typeInput = window.prompt(
    `Callout type (${CALLOUT_TYPES.join('/')})`,
    editor.value.isActive('callout') ? editor.value.getAttributes('callout')?.type || 'info' : 'info'
  )
  if (typeInput === null) {
    return
  }

  const type = normalizeCalloutType(typeInput)

  if (editor.value.isActive('callout')) {
    editor.value.chain().focus().updateAttributes('callout', { type }).run()
    return
  }

  const textInput = window.prompt('Callout text', 'Key takeaway')
  if (textInput === null) {
    return
  }

  const text = textInput.trim() || 'Callout content'

  editor.value
    .chain()
    .focus()
    .setCallout(
      { type },
      [
        {
          type: 'paragraph',
          content: [{ type: 'text', text }]
        }
      ]
    )
    .insertContent({ type: 'paragraph' })
    .run()
}

// 评论入口:
// - 有选区: 给选中文本打 comment mark
// - 无选区但光标在 comment 上: 仅更新评论内容
const addComment = () => {
  if (!editor.value || props.readonly) {
    return
  }

  const { empty, from, to } = editor.value.state.selection
  const activeAttrs = editor.value.getAttributes(COMMENT_MARK_NAME) || {}
  const defaultText = normalizeCommentText(activeAttrs.commentText)

  if (empty && !editor.value.isActive(COMMENT_MARK_NAME)) {
    notifySaveState('ready', 'Select text to add a comment')
    return
  }

  const input = window.prompt('Comment', defaultText || 'Need follow-up')
  if (input === null) {
    return
  }

  const commentText = normalizeCommentText(input)
  if (!commentText) {
    return
  }

  const commentId = activeAttrs.commentId || generateCommentId()
  const createdAt = activeAttrs.createdAt || new Date().toISOString()

  if (empty && editor.value.isActive(COMMENT_MARK_NAME)) {
    editor.value
      .chain()
      .focus()
      .updateAttributes(COMMENT_MARK_NAME, {
        commentId,
        commentText,
        createdAt
      })
      .run()
  } else {
    editor.value
      .chain()
      .focus()
      .setTextSelection({ from, to })
      .setComment({
        commentId,
        commentText,
        createdAt
      })
      .run()
  }

  persistContent(editor.value)
  refreshCommentItems(editor.value)
  activeCommentId.value = commentId
  notifySaveState('saved', 'Comment saved')
}

const toIntegerOrNull = (value) => {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) {
    return null
  }
  return Math.trunc(numberValue)
}

const getDocMaxPosition = (instance) => {
  const maxPosition = instance?.state?.doc?.content?.size
  return Number.isInteger(maxPosition) && maxPosition >= 0 ? maxPosition : null
}

const normalizeSelectionRange = (instance, rangeLike) => {
  const maxPosition = getDocMaxPosition(instance)
  if (!instance || !rangeLike || maxPosition === null) {
    return null
  }

  const rawFrom = toIntegerOrNull(rangeLike.from)
  const rawTo = toIntegerOrNull(rangeLike.to)
  if (rawFrom === null || rawTo === null) {
    return null
  }

  const left = Math.min(rawFrom, rawTo)
  const right = Math.max(rawFrom, rawTo)
  const from = Math.max(0, Math.min(left, maxPosition))
  const to = Math.max(0, Math.min(right, maxPosition))

  return { from, to, maxPosition }
}

// 从侧栏点击评论时，将选区定位到该评论首段范围。
const focusComment = (commentId) => {
  if (!editor.value || !commentId) {
    return { ok: false, message: 'Comment id is required' }
  }

  const target = commentItems.value.find((item) => item.id === commentId)
  if (!target || !Array.isArray(target.ranges) || target.ranges.length === 0) {
    return { ok: false, message: 'Comment not found' }
  }

  const firstRange = normalizeSelectionRange(editor.value, target.ranges[0])
  if (!firstRange) {
    return { ok: false, message: 'Invalid comment range' }
  }

  const executed = editor.value
    .chain()
    .focus()
    .setTextSelection({ from: firstRange.from, to: firstRange.to })
    .run()
  if (!executed) {
    return { ok: false, message: 'Focus comment command failed' }
  }
  const smoothScrolled = smoothScrollToEditorPosition(editor.value, firstRange.from)
  if (!smoothScrolled) {
    editor.value.commands.scrollIntoView()
  }

  activeCommentId.value = commentId
  return {
    ok: true,
    data: {
      commentId,
      from: firstRange.from,
      to: firstRange.to
    }
  }
}

// 删除评论只移除 mark，不改正文文本内容。
const removeComment = (commentId) => {
  if (!editor.value || props.readonly || !commentId) {
    return
  }

  const target = commentItems.value.find((item) => item.id === commentId)
  if (!target || !Array.isArray(target.ranges) || target.ranges.length === 0) {
    return
  }

  const ranges = [...target.ranges].sort((a, b) => b.from - a.from)
  const chain = editor.value.chain().focus()
  ranges.forEach((range) => {
    chain.setTextSelection({ from: range.from, to: range.to }).unsetComment()
  })
  chain.run()

  persistContent(editor.value)
  refreshCommentItems(editor.value)
  syncActiveCommentFromSelection(editor.value)
  notifySaveState('saved', 'Comment removed')
}

const runTableAction = (action) => {
  if (!editor.value || props.readonly || !editor.value.isActive('table')) {
    return
  }

  const chain = editor.value.chain().focus()
  const actionMap = {
    addRowBefore: () => chain.addRowBefore().run(),
    addRowAfter: () => chain.addRowAfter().run(),
    deleteRow: () => chain.deleteRow().run(),
    addColumnBefore: () => chain.addColumnBefore().run(),
    addColumnAfter: () => chain.addColumnAfter().run(),
    deleteColumn: () => chain.deleteColumn().run(),
    mergeCells: () => chain.mergeCells().run(),
    splitCell: () => chain.splitCell().run(),
    deleteTable: () => chain.deleteTable().run()
  }

  const handler = actionMap[action]
  if (handler) {
    handler()
    closeTableAxisMenus()
    nextTick(() => updateTableControls(editor.value))
  }
}

// 恢复到默认内容，同时清理本地草稿。
const resetContent = () => {
  if (!editor.value || props.readonly) {
    return
  }

  clearTimeout(persistTimer)
  localStorage.removeItem(STORAGE_KEY)
  editor.value.commands.setContent(defaultContent)
  persistContent(editor.value)
  refreshCommentItems(editor.value)
  syncActiveCommentFromSelection(editor.value)
  notifySaveState('ready', 'Reset to default content')
  hideTableControls()
}

const selectRange = (payload = {}) => {
  if (!editor.value) {
    return { ok: false, message: 'Editor is not ready' }
  }

  const normalizedRange = normalizeSelectionRange(editor.value, payload)
  if (!normalizedRange) {
    return { ok: false, message: 'Invalid selection payload, expected { from, to }' }
  }

  const executed = editor.value
    .chain()
    .focus()
    .setTextSelection({ from: normalizedRange.from, to: normalizedRange.to })
    .scrollIntoView()
    .run()
  if (!executed) {
    return { ok: false, message: 'Select range command failed' }
  }

  return {
    ok: true,
    data: {
      from: normalizedRange.from,
      to: normalizedRange.to,
      maxPosition: normalizedRange.maxPosition
    }
  }
}

const scrollToSelection = () => {
  if (!editor.value) {
    return { ok: false, message: 'Editor is not ready' }
  }

  const currentSelection = editor.value.state?.selection
  const executed = editor.value.chain().focus().run()
  if (!executed) {
    return { ok: false, message: 'Scroll command failed' }
  }
  const smoothScrolled = smoothScrollToEditorPosition(editor.value, currentSelection?.from ?? 0)
  if (!smoothScrolled) {
    editor.value.commands.scrollIntoView()
  }

  return {
    ok: true,
    data: {
      from: currentSelection?.from ?? null,
      to: currentSelection?.to ?? null
    }
  }
}

const jumpToHeading = (payload = {}) => {
  if (!editor.value) {
    return { ok: false, message: 'Editor is not ready' }
  }

  const headingText = String(payload?.text || '')
    .trim()
    .toLowerCase()
  if (!headingText) {
    return { ok: false, message: 'Heading text is required' }
  }

  const headingLevel = toIntegerOrNull(payload?.level)
  if (headingLevel !== null && (headingLevel < 1 || headingLevel > 6)) {
    return { ok: false, message: 'Heading level must be between 1 and 6' }
  }

  const occurrenceRaw = toIntegerOrNull(payload?.occurrence)
  const occurrence = occurrenceRaw !== null ? Math.max(1, occurrenceRaw) : 1
  const smooth = payload?.smooth !== false
  const matches = []

  editor.value.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'heading') {
      return
    }

    const nodeLevel = Number(node.attrs?.level || 0)
    if (headingLevel !== null && nodeLevel !== headingLevel) {
      return
    }

    const currentText = String(node.textContent || '')
      .trim()
      .toLowerCase()
    if (currentText !== headingText) {
      return
    }

    const from = pos + 1
    const to = Math.max(from, pos + node.nodeSize - 1)
    matches.push({
      from,
      to,
      level: nodeLevel,
      text: node.textContent || ''
    })
  })

  const target = matches[occurrence - 1]
  if (!target) {
    return { ok: false, message: 'Heading not found' }
  }

  const executed = editor.value
    .chain()
    .focus()
    .setTextSelection({ from: target.from, to: target.to })
    .run()
  if (!executed) {
    return { ok: false, message: 'Jump heading command failed' }
  }
  if (smooth) {
    const smoothScrolled = smoothScrollToEditorPosition(editor.value, target.from, {
      behavior: 'smooth',
      block: 'center',
      offset: 108
    })
    if (!smoothScrolled) {
      editor.value.commands.scrollIntoView()
    }
  } else {
    editor.value.commands.scrollIntoView()
  }

  return {
    ok: true,
    data: {
      ...target,
      occurrence,
      smooth,
      totalMatches: matches.length
    }
  }
}

const jumpToText = (payload = {}) => {
  if (!editor.value) {
    return { ok: false, message: 'Editor is not ready' }
  }

  const queryRaw = String(payload?.text || '').trim()
  if (!queryRaw) {
    return { ok: false, message: 'Text query is required' }
  }

  const caseSensitive = payload?.caseSensitive === true
  const occurrenceRaw = toIntegerOrNull(payload?.occurrence)
  const occurrence = occurrenceRaw !== null ? Math.max(1, occurrenceRaw) : 1
  const smooth = payload?.smooth !== false
  const needle = caseSensitive ? queryRaw : queryRaw.toLowerCase()
  const matches = []

  editor.value.state.doc.descendants((node, pos) => {
    if (!node?.isText || typeof node.text !== 'string' || node.text.length === 0) {
      return
    }

    const rawText = node.text
    const haystack = caseSensitive ? rawText : rawText.toLowerCase()
    let searchStart = 0

    while (searchStart <= haystack.length) {
      const matchIndex = haystack.indexOf(needle, searchStart)
      if (matchIndex === -1) {
        break
      }

      const from = pos + matchIndex
      const to = from + queryRaw.length
      const snippetStart = Math.max(0, matchIndex - 20)
      const snippetEnd = Math.min(rawText.length, matchIndex + queryRaw.length + 20)
      matches.push({
        from,
        to,
        snippet: rawText.slice(snippetStart, snippetEnd)
      })

      searchStart = matchIndex + Math.max(queryRaw.length, 1)
    }
  })

  const target = matches[occurrence - 1]
  if (!target) {
    return { ok: false, message: 'Text not found' }
  }

  const executed = editor.value
    .chain()
    .focus()
    .setTextSelection({ from: target.from, to: target.to })
    .run()
  if (!executed) {
    return { ok: false, message: 'Jump text command failed' }
  }

  if (smooth) {
    const smoothScrolled = smoothScrollToEditorPosition(editor.value, target.from, {
      behavior: 'smooth',
      block: 'center',
      offset: 108
    })
    if (!smoothScrolled) {
      editor.value.commands.scrollIntoView()
    }
  } else {
    editor.value.commands.scrollIntoView()
  }

  return {
    ok: true,
    data: {
      ...target,
      text: queryRaw,
      occurrence,
      caseSensitive,
      smooth,
      totalMatches: matches.length
    }
  }
}

const inspectTextNodes = (payload = {}) => {
  if (!editor.value) {
    return { ok: false, message: 'Editor is not ready' }
  }

  const limitRaw = toIntegerOrNull(payload?.limit)
  const limit = limitRaw !== null ? Math.max(1, Math.min(limitRaw, 500)) : 100
  const includeMarks = payload?.includeMarks !== false
  const queryRaw = String(payload?.query || '').trim()
  const caseSensitive = payload?.caseSensitive === true
  const query = caseSensitive ? queryRaw : queryRaw.toLowerCase()
  const rows = []
  let total = 0

  editor.value.state.doc.descendants((node, pos) => {
    if (!node?.isText || typeof node.text !== 'string' || node.text.length === 0) {
      return
    }

    const text = node.text
    if (query) {
      const haystack = caseSensitive ? text : text.toLowerCase()
      if (!haystack.includes(query)) {
        return
      }
    }

    total += 1
    if (rows.length >= limit) {
      return
    }

    const row = {
      from: pos,
      to: pos + text.length,
      size: text.length,
      text
    }

    if (includeMarks) {
      row.marks = Array.isArray(node.marks)
        ? node.marks.map((mark) => ({
            name: mark?.type?.name || '',
            attrs: mark?.attrs || {}
          }))
        : []
    }

    rows.push(row)
  })

  return {
    ok: true,
    data: {
      total,
      returned: rows.length,
      limit,
      query: queryRaw,
      caseSensitive,
      rows
    }
  }
}

// markdown 导入后需要重新走媒体回填与侧栏同步流程。
const importMarkdown = (markdownText) => {
  if (!editor.value) {
    return { ok: false, message: 'Editor is not ready' }
  }

  try {
    editor.value.commands.setContent(markdownText, { contentType: 'markdown' })
    persistContent(editor.value)
    notifySaveState('saved', 'Markdown imported')
    nextTick(async () => {
      await hydrateEditorMediaSources(editor.value)
      updateTableControls(editor.value)
      refreshCommentItems(editor.value)
      syncActiveCommentFromSelection(editor.value)
    })
    return { ok: true }
  } catch (error) {
    notifySaveState('error', 'Markdown import failed')
    return { ok: false, message: 'Markdown import failed' }
  }
}

// markdown 导出:
// - 优先走 markdown manager（保证自定义扩展序列化）
// - 检测到降级节点时追加注释提示
const exportMarkdown = () => {
  if (!editor.value || typeof editor.value.getMarkdown !== 'function') {
    return ''
  }
  const serializableJson = normalizeDocumentForStorage(editor.value.getJSON())
  const markdownManager = editor.value.storage?.markdown?.manager
  const markdown =
    markdownManager && typeof markdownManager.serialize === 'function'
      ? markdownManager.serialize(serializableJson)
      : editor.value.getMarkdown()
  const degradeState = detectMarkdownDowngrade(editor.value.getJSON())

  if (degradeState.hasVideo || degradeState.hasMath) {
    const notes = []
    if (degradeState.hasVideo) {
      notes.push('localVideo')
    }
    if (degradeState.hasMath) {
      notes.push('inlineMath')
    }
    notifySaveState('ready', `Markdown downgraded nodes: ${notes.join(', ')}`)
    return `${markdown}\n\n<!-- markdown-downgraded: ${notes.join(', ')} -->\n`
  }

  return markdown
}

// 暴露给父组件（App.vue）在 More 菜单中调用。
defineExpose({
  importMarkdown,
  exportMarkdown,
  selectRange,
  scrollToSelection,
  jumpToHeading,
  jumpToText,
  inspectTextNodes,
  focusComment
})

onBeforeUnmount(() => {
  // 卸载时必须清理所有监听和定时器，避免重复注册和内存泄漏。
  clearTimeout(persistTimer)
  endBlockDrag(false)
  window.removeEventListener('resize', handleViewportChange)
  window.removeEventListener('scroll', handleViewportChange, true)
  document.removeEventListener('click', handleDocumentClick)
  if (editorCanvasRef.value) {
    editorCanvasRef.value.removeEventListener('mousemove', handleEditorCanvasMouseMove)
    editorCanvasRef.value.removeEventListener('mouseleave', handleEditorCanvasMouseLeave)
    editorCanvasRef.value.removeEventListener('click', handleEditorCanvasClick)
  }
})
</script>

<style scoped>
.editor-wrap {
  width: 100%;
  border-radius: 10px;
  position: relative;
  overflow: visible;
}

.toolbar {
  position: sticky;
  top: 56px;
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 0 10px;
  margin-bottom: 10px;
  background: rgba(251, 251, 250, 0.9);
  border-bottom: 1px solid #efefed;
  backdrop-filter: blur(6px);
}

.toolbar.readonly {
  opacity: 0.62;
}

.toolbar-group {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.toolbar-group-history {
  margin-left: auto;
}

.toolbar-label {
  color: #9b9a97;
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  margin-right: 2px;
}

.toolbar-divider {
  width: 1px;
  height: 18px;
  background: #e6e6e3;
  margin: 0 4px;
}

.toolbar button {
  padding: 5px 8px;
  border: none;
  background: transparent;
  color: #585753;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  line-height: 1;
  text-transform: capitalize;
}

.toolbar button.active {
  color: #2f3437;
  background: #ececea;
}

.toolbar button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.toolbar button:hover:not(:disabled) {
  background: #efefed;
}

.toolbar button.swatch {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  padding: 0;
}

.toolbar button.swatch span {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.12);
}

.toolbar button.danger {
  color: #a33a3a;
}

.editor-canvas {
  position: relative;
}

.editor-layout {
  position: relative;
}

.editor-main-column {
  min-width: 0;
}

.comment-sidebar {
  position: absolute;
  top: 108px;
  left: calc(100% + 16px);
  width: 280px;
  z-index: 14;
}

.editor-canvas.block-dragging {
  cursor: grabbing;
}

.block-drag-handle {
  position: absolute;
  z-index: 9;
  width: 22px;
  height: 22px;
  border: 1px solid #dfdfdc;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.96);
  color: #84827d;
  cursor: grab;
  display: grid;
  place-items: center;
  line-height: 1;
  font-size: 14px;
  box-shadow: 0 6px 14px rgba(15, 15, 15, 0.08);
}

.block-drag-handle:hover {
  background: #f3f3f1;
  border-color: #d5d5d2;
}

.block-drag-handle.dragging {
  cursor: grabbing;
}

.block-drop-indicator {
  position: absolute;
  z-index: 8;
  left: 0;
  right: 0;
  height: 2px;
  background: #2f3437;
  border-radius: 999px;
}

:global(body.is-block-dragging) {
  user-select: none;
  cursor: grabbing;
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

.table-axis-handle {
  position: absolute;
  z-index: 7;
  border: 2px solid #ffffff;
  background: #8f8e89;
  border-radius: 4px;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease;
}

.table-axis-handle.row {
  width: 6px;
  height: 18px;
}

.table-axis-handle.col {
  width: 18px;
  height: 6px;
}

.editor-canvas.table-active:hover .table-axis-handle,
.editor-canvas.table-menu-open .table-axis-handle {
  opacity: 1;
  pointer-events: auto;
}

.table-axis-menu {
  position: absolute;
  z-index: 8;
  min-width: 154px;
  border: 1px solid #e4e4e1;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 26px rgba(15, 15, 15, 0.1);
  padding: 4px;
}

.table-axis-menu button {
  width: 100%;
  border: none;
  background: transparent;
  color: #585753;
  border-radius: 6px;
  font-size: 12px;
  text-align: left;
  line-height: 1;
  padding: 8px 9px;
  cursor: pointer;
}

.table-axis-menu button:hover {
  background: #f2f2f0;
}

.table-axis-menu button.danger {
  color: #a33a3a;
}

.table-edge-plus {
  position: absolute;
  z-index: 7;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1px solid #d8d8d5;
  background: #fff;
  color: #56544f;
  cursor: pointer;
  line-height: 1;
  display: grid;
  place-items: center;
  box-shadow: 0 3px 10px rgba(15, 15, 15, 0.06);
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease, background 120ms ease;
}

.editor-canvas.table-active:hover .table-edge-plus,
.editor-canvas.table-menu-open .table-edge-plus {
  opacity: 1;
  pointer-events: auto;
}

.table-edge-plus:hover {
  background: #f2f2f0;
}

.media-input {
  display: none;
}

.editor-footer {
  display: flex;
  gap: 14px;
  align-items: center;
  border-top: 1px solid #efefed;
  margin-top: 8px;
  padding: 10px 0;
  color: #7b7a76;
  font-size: 12px;
}

.comment-panel {
  border: 1px solid #ececea;
  border-radius: 10px;
  background: #fff;
  padding: 10px;
  max-height: calc(100vh - 140px);
  overflow: auto;
}

.comment-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #6d6b66;
  font-size: 12px;
  margin-bottom: 8px;
}

.comment-panel-empty {
  margin: 0;
  color: #9b9a97;
  font-size: 12px;
}

.comment-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.comment-item {
  display: flex;
  align-items: stretch;
  gap: 6px;
  border: 1px solid #ebeae8;
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}

.comment-item.active {
  border-color: #d6b15f;
  box-shadow: 0 0 0 1px rgba(214, 177, 95, 0.2);
}

.comment-main {
  flex: 1 1 auto;
  border: none;
  background: transparent;
  text-align: left;
  padding: 8px 10px;
  cursor: pointer;
}

.comment-main:hover {
  background: #faf9f6;
}

.comment-text {
  display: block;
  font-size: 12px;
  color: #37352f;
  margin-bottom: 2px;
}

.comment-snippet {
  display: block;
  font-size: 12px;
  color: #8b8a86;
}

.comment-remove {
  flex: 0 0 auto;
  border: none;
  border-left: 1px solid #ebeae8;
  background: transparent;
  color: #a33a3a;
  font-size: 12px;
  padding: 0 10px;
  cursor: pointer;
}

.comment-remove:hover:not(:disabled) {
  background: #fff5f5;
}

.comment-remove:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

@media (max-width: 1440px) {
  .comment-sidebar {
    position: static;
    width: auto;
    z-index: auto;
  }

  .comment-panel {
    max-height: none;
  }
}
</style>
