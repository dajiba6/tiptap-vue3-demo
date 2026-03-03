<template>
  <aside class="comment-sidebar">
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
          <button type="button" class="comment-main" @click="emit('focus', comment.id)">
            <span class="comment-text">{{ comment.text || 'Untitled comment' }}</span>
            <span class="comment-snippet">{{ comment.snippet || '(empty selection)' }}</span>
          </button>
          <button
            type="button"
            class="comment-remove"
            :disabled="readonly"
            @click="emit('remove', comment.id)"
          >
            Remove
          </button>
        </li>
      </ul>
    </div>
  </aside>
</template>

<script setup>
defineProps({
  commentItems: {
    type: Array,
    default: () => []
  },
  activeCommentId: {
    default: null
  },
  readonly: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['focus', 'remove'])
</script>

<style scoped>
.comment-sidebar {
  position: absolute;
  top: 108px;
  left: calc(100% + 16px);
  width: 280px;
  z-index: 14;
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
