<script setup lang="ts">
import { computed, ref } from 'vue';

interface Props {
  label: string;
  question: string;
  options: string[];
  deadline: string;
  summary: string;
}

const props = defineProps<Props>();
const expanded = ref(false);
const previewCount = 3;

const visibleOptions = computed(() => {
  return expanded.value ? props.options : props.options.slice(0, previewCount);
});

const deadlineInfo = computed(() => {
  const date = new Date(props.deadline);

  if (!Number.isFinite(date.getTime())) {
    return {
      text: '-',
      expired: false,
    };
  }

  return {
    text: date.toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    expired: date.getTime() <= Date.now(),
  };
});
</script>

<template>
  <section class="editor-history-choice">
    <div class="editor-history-choice-heading">
      <span class="editor-history-choice-label">{{ label }}</span>
    </div>
    <p class="editor-history-choice-question">{{ question || '-' }}</p>
    <ol class="editor-history-choice-options">
      <li v-for="(option, index) in visibleOptions" :key="index">
        {{ option || $t('enhancedTopic.pollHistory.missingOption', { index: index + 1 }) }}
      </li>
    </ol>
    <ElButton
      v-if="options.length > previewCount"
      class="editor-history-choice-toggle"
      type="primary"
      link
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{
        expanded
          ? $t('enhancedTopic.pollHistory.collapse')
          : $t('enhancedTopic.pollHistory.expandOptions', { count: options.length - previewCount })
      }}
    </ElButton>
    <p class="editor-history-choice-meta">
      <slot name="deadline" :time="deadlineInfo.text"></slot>
      <span v-if="deadlineInfo.expired" class="editor-history-choice-expired">
        {{ $t('enhancedTopic.pollHistory.expired') }}
      </span>
    </p>
    <p class="editor-history-choice-meta">{{ summary }}</p>
  </section>
</template>

<style lang="scss" scoped>
.editor-history-choice {
  margin-top: 16px;
  font-size: 14px;
  line-height: 25px;
  overflow-wrap: anywhere;
}

.editor-history-choice-heading {
  display: flex;
}

.editor-history-choice-label {
  padding-left: 5px;
  color: var(--el-text-color-regular);
  border-left: 3px solid var(--el-color-primary);
  border-radius: var(--el-border-radius-small);
}

.editor-history-choice-question {
  margin: 8px 0 4px;
  white-space: pre-wrap;
}

.editor-history-choice-options {
  padding-left: 24px;
  margin: 0 0 8px;
  white-space: pre-wrap;
  list-style: decimal;
}

.editor-history-choice-toggle {
  margin-bottom: 8px;
}

.editor-history-choice-meta {
  margin: 0;
  font-size: var(--el-font-size-small);
  color: var(--el-text-color-secondary);
}

.editor-history-choice-expired {
  margin-left: 6px;
  color: var(--el-color-warning);
}
</style>
