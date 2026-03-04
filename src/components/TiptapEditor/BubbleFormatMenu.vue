<template>
  <div
    v-if="open && editor"
    class="bubble-format-menu"
    :style="{ left: `${left}px`, top: `${top}px` }"
  >
    <button
      type="button"
      :class="{ active: editor.isActive('bold') }"
      @mousedown.prevent
      @click="editor.chain().focus().toggleBold().run()"
    >
      B
    </button>
    <button
      type="button"
      :class="{ active: editor.isActive('italic') }"
      @mousedown.prevent
      @click="editor.chain().focus().toggleItalic().run()"
    >
      I
    </button>
    <button
      type="button"
      :class="{ active: editor.isActive('underline') }"
      @mousedown.prevent
      @click="editor.chain().focus().toggleUnderline().run()"
    >
      U
    </button>
    <button
      type="button"
      :class="{ active: editor.isActive('strike') }"
      @mousedown.prevent
      @click="editor.chain().focus().toggleStrike().run()"
    >
      S
    </button>
    <span class="divider"></span>
    <button
      type="button"
      :class="{ active: editor.isActive('link') }"
      @mousedown.prevent
      @click="emit('set-link')"
    >
      Link
    </button>
    <button
      type="button"
      :disabled="!editor.isActive('link')"
      @mousedown.prevent
      @click="editor.chain().focus().unsetLink().run()"
    >
      Unset
    </button>
    <button
      type="button"
      :class="{ active: editor.isActive('comment') }"
      @mousedown.prevent
      @click="emit('add-comment')"
    >
      Comment
    </button>
    <span class="divider"></span>
    <button
      v-for="color in textColors"
      :key="color.value"
      type="button"
      class="swatch"
      :class="{ active: editor.isActive('textStyle', { color: color.value }) }"
      :title="`Text ${color.label}`"
      :aria-label="`Set text color ${color.label}`"
      @mousedown.prevent
      @click="editor.chain().focus().setColor(color.value).run()"
    >
      <span :style="{ backgroundColor: color.value }"></span>
    </button>
    <button
      type="button"
      :class="{ active: editor.isActive('highlight') }"
      @mousedown.prevent
      @click="editor.chain().focus().toggleHighlight({ color: highlightColor }).run()"
    >
      Highlight
    </button>
    <button
      type="button"
      @mousedown.prevent
      @click="editor.chain().focus().unsetColor().unsetHighlight().run()"
    >
      Clear
    </button>
  </div>
</template>

<script setup>
defineProps({
  open: {
    type: Boolean,
    default: false
  },
  left: {
    type: Number,
    default: 0
  },
  top: {
    type: Number,
    default: 0
  },
  editor: {
    type: Object,
    default: null
  },
  readonly: {
    type: Boolean,
    default: false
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

const emit = defineEmits(['set-link', 'add-comment'])
</script>

<style scoped>
.bubble-format-menu {
  position: absolute;
  z-index: 18;
  display: flex;
  align-items: center;
  gap: 4px;
  border: 1px solid #dddcd8;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12);
  padding: 4px;
}

.bubble-format-menu button {
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #4e4c46;
  padding: 5px 8px;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}

.bubble-format-menu button.active {
  color: #262521;
  background: #ececea;
}

.bubble-format-menu button:hover:not(:disabled) {
  background: #efefed;
}

.bubble-format-menu button:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.bubble-format-menu .divider {
  width: 1px;
  height: 16px;
  margin: 0 2px;
  background: #e3e2de;
}

.bubble-format-menu button.swatch {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  padding: 0;
}

.bubble-format-menu button.swatch span {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.14);
}
</style>
