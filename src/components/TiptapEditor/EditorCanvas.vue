<template>
  <div
    :ref="setCanvasRef"
    :class="canvasClass"
    @mousemove="emit('canvas-mousemove', $event)"
    @mouseleave="emit('canvas-mouseleave', $event)"
    @click="emit('canvas-click', $event)"
  >
    <EditorContent :editor="editor" class="editor-content" />

    <template v-if="editor && blockDragUi.visible && !readonly">
      <button
        type="button"
        class="block-drag-handle"
        :class="{ dragging: blockDragUi.dragging }"
        :style="{ top: `${blockDragUi.handleTop}px`, left: `${blockDragUi.handleLeft}px` }"
        aria-label="Drag block"
        @mousedown="emit('block-handle-mousedown', $event)"
      >
        ⋮⋮
      </button>

      <button
        v-if="!blockDragUi.dragging"
        type="button"
        class="block-menu-trigger"
        :style="{ top: `${blockDragUi.handleTop}px`, left: `${blockDragUi.handleLeft + 26}px` }"
        aria-label="Block menu"
        @mousedown.prevent
        @click="emit('block-handle-menu-click', $event)"
      >
        +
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
        @click="emit('table-axis-toggle', 'row')"
      ></button>

      <div
        v-if="tableUi.rowMenuOpen"
        class="table-axis-menu row"
        :style="{ top: `${tableUi.rowMenuTop}px`, left: `${tableUi.rowMenuLeft}px` }"
      >
        <button type="button" @click="emit('table-action', 'addRowBefore')">Insert row above</button>
        <button type="button" @click="emit('table-action', 'addRowAfter')">Insert row below</button>
        <button type="button" class="danger" @click="emit('table-action', 'deleteRow')">Delete row</button>
      </div>

      <button
        type="button"
        class="table-axis-handle col"
        :style="{ top: `${tableUi.colHandleTop}px`, left: `${tableUi.colHandleLeft}px` }"
        aria-label="Column options"
        @click="emit('table-axis-toggle', 'col')"
      ></button>

      <div
        v-if="tableUi.colMenuOpen"
        class="table-axis-menu col"
        :style="{ top: `${tableUi.colMenuTop}px`, left: `${tableUi.colMenuLeft}px` }"
      >
        <button type="button" @click="emit('table-action', 'addColumnBefore')">Insert column left</button>
        <button type="button" @click="emit('table-action', 'addColumnAfter')">Insert column right</button>
        <button type="button" class="danger" @click="emit('table-action', 'deleteColumn')">Delete column</button>
      </div>

      <button
        type="button"
        class="table-edge-plus right"
        :style="{ top: `${tableUi.rightTop}px`, left: `${tableUi.rightLeft}px` }"
        aria-label="Add column"
        @click="emit('table-action', 'addColumnAfter')"
      >
        +
      </button>

      <button
        type="button"
        class="table-edge-plus bottom"
        :style="{ top: `${tableUi.bottomTop}px`, left: `${tableUi.bottomLeft}px` }"
        aria-label="Add row"
        @click="emit('table-action', 'addRowAfter')"
      >
        +
      </button>
    </template>

    <slot name="overlay"></slot>
  </div>

  <div v-if="editor" class="editor-footer">
    <span>Characters: {{ editorMetrics.characters }}</span>
    <span>Words: {{ editorMetrics.words }}</span>
    <span>{{ readonly ? 'Readonly mode' : 'Editing mode' }}</span>
  </div>
</template>

<script setup>
import { EditorContent } from '@tiptap/vue-3'

defineProps({
  editor: {
    type: Object,
    default: null
  },
  readonly: {
    type: Boolean,
    default: false
  },
  editorMetrics: {
    type: Object,
    default: () => ({ characters: 0, words: 0 })
  },
  blockDragUi: {
    type: Object,
    required: true
  },
  tableUi: {
    type: Object,
    required: true
  },
  canvasClass: {
    type: [String, Array, Object],
    default: ''
  },
  setCanvasRef: {
    type: Function,
    default: null
  }
})

const emit = defineEmits([
  'canvas-mousemove',
  'canvas-mouseleave',
  'canvas-click',
  'block-handle-mousedown',
  'block-handle-menu-click',
  'table-axis-toggle',
  'table-action'
])
</script>

<style scoped>
.editor-canvas {
  position: relative;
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

.block-menu-trigger {
  position: absolute;
  z-index: 9;
  width: 22px;
  height: 22px;
  border: 1px solid #dfdfdc;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.96);
  color: #6f6d67;
  cursor: pointer;
  display: grid;
  place-items: center;
  line-height: 1;
  font-size: 14px;
  box-shadow: 0 6px 14px rgba(15, 15, 15, 0.08);
}

.block-menu-trigger:hover {
  background: #f3f3f1;
  border-color: #d5d5d2;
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
</style>
