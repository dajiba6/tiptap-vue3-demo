<template>
  <div
    v-if="open"
    class="slash-command-menu"
    :style="{ left: `${left}px`, top: `${top}px` }"
    role="listbox"
    aria-label="Slash commands"
  >
    <div class="slash-command-header">
      <span>/{{ query }}</span>
    </div>

    <div v-if="items.length === 0" class="slash-command-empty">
      No command found
    </div>

    <button
      v-for="(item, index) in items"
      :key="item.id"
      type="button"
      class="slash-command-item"
      :class="{ active: index === selectedIndex }"
      @mousedown.prevent
      @click="emit('select', item.id)"
    >
      <span class="label">{{ item.label }}</span>
      <span v-if="item.group" class="group">{{ item.group }}</span>
    </button>
  </div>
</template>

<script setup>
defineProps({
  open: {
    type: Boolean,
    default: false
  },
  query: {
    type: String,
    default: ''
  },
  left: {
    type: Number,
    default: 0
  },
  top: {
    type: Number,
    default: 0
  },
  selectedIndex: {
    type: Number,
    default: 0
  },
  items: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['select'])
</script>

<style scoped>
.slash-command-menu {
  position: absolute;
  z-index: 20;
  min-width: 240px;
  max-width: 340px;
  max-height: 320px;
  overflow: auto;
  border: 1px solid #dddcd8;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.12);
  padding: 6px;
}

.slash-command-header {
  padding: 4px 8px 6px;
  color: #8a877f;
  font-size: 12px;
  line-height: 1;
}

.slash-command-empty {
  padding: 8px 10px;
  font-size: 12px;
  color: #8c8a84;
}

.slash-command-item {
  width: 100%;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #35342f;
  text-align: left;
  padding: 8px 10px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.slash-command-item:hover,
.slash-command-item.active {
  background: #f1f1ef;
}

.slash-command-item .label {
  font-size: 12px;
}

.slash-command-item .group {
  font-size: 11px;
  color: #8f8d86;
  text-transform: uppercase;
}
</style>
