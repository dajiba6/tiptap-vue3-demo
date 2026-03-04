<template>
  <div
    v-if="open"
    class="block-handle-menu"
    :style="{ left: `${left}px`, top: `${top}px` }"
  >
    <div class="group">
      <span class="label">Insert</span>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-paragraph')">Paragraph</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-heading-1')">Heading 1</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-heading-2')">Heading 2</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-bullet')">Bullet</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-number')">Number</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-task')">Task</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-quote')">Quote</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-code')">Code</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-rule')">Rule</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-callout')">Callout</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-table')">Table</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-image')">Image</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-video')">Video</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'insert-math')">Math</button>
    </div>

    <div class="group">
      <span class="label">Turn Into</span>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-paragraph')">Paragraph</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-heading-1')">Heading 1</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-heading-2')">Heading 2</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-bullet')">Bullet</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-number')">Number</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-task')">Task</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-quote')">Quote</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'turn-code')">Code</button>
    </div>

    <div class="group">
      <span class="label">Actions</span>
      <button type="button" @mousedown.prevent @click="emit('action', 'align-left')">Align Left</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'align-center')">Align Center</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'align-right')">Align Right</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'align-justify')">Align Justify</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'duplicate-block')">Duplicate</button>
      <button type="button" class="danger" @mousedown.prevent @click="emit('action', 'delete-block')">Delete</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'undo')">Undo</button>
      <button type="button" @mousedown.prevent @click="emit('action', 'redo')">Redo</button>
      <button type="button" class="danger" @mousedown.prevent @click="emit('action', 'reset-content')">Reset</button>
    </div>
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
  }
})

const emit = defineEmits(['action'])
</script>

<style scoped>
.block-handle-menu {
  position: absolute;
  z-index: 19;
  width: 230px;
  max-height: 380px;
  overflow: auto;
  border: 1px solid #dddcd8;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.12);
  padding: 6px;
}

.group {
  border-bottom: 1px solid #f0efeb;
  padding: 2px 0 6px;
  margin-bottom: 6px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
}

.group:last-child {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}

.label {
  grid-column: 1 / -1;
  color: #8d8b85;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 2px 6px 4px;
}

.group button {
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #43413b;
  font-size: 12px;
  line-height: 1;
  text-align: left;
  padding: 7px 8px;
  cursor: pointer;
}

.group button:hover {
  background: #f0f0ee;
}

.group button.danger {
  color: #a13b3b;
}
</style>
