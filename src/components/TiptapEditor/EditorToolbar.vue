<template>
  <div v-if="editor" :class="['toolbar', { readonly }]">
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
        @click="emit('insert-callout')"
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
        @click="emit('set-link')"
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
        @click="emit('add-comment')"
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
      <button type="button" :disabled="readonly" @click="emit('trigger-image-upload')">Image</button>
      <button type="button" :disabled="readonly" @click="emit('trigger-video-upload')">Video</button>
      <button type="button" :disabled="readonly" @click="emit('insert-math')">Math</button>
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
      <button type="button" :disabled="readonly" class="danger" @click="emit('reset-content')">Reset</button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  editor: {
    type: Object,
    default: null
  },
  readonly: {
    type: Boolean,
    default: false
  },
  headingLevels: {
    type: Array,
    default: () => []
  },
  alignments: {
    type: Array,
    default: () => []
  },
  textColors: {
    type: Array,
    default: () => []
  },
  highlightColor: {
    type: String,
    default: '#fef08a'
  }
})

const emit = defineEmits([
  'set-link',
  'insert-callout',
  'add-comment',
  'trigger-image-upload',
  'trigger-video-upload',
  'insert-math',
  'reset-content'
])
</script>

<style scoped>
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
</style>
