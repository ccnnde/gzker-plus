<script setup lang="ts">
import { computed } from 'vue';

import { t } from '@/i18n';

import EditorHistoryChoice from './EditorHistoryChoice.vue';

import type { TopicGuessDraft } from '@/types';

interface Props {
  draft: TopicGuessDraft;
}

const props = defineProps<Props>();

const summary = computed(() => {
  const draft = props.draft;

  return t('enhancedTopic.guessEditor.history', {
    seed: draft.seedAmount ?? 0,
    min: draft.minBet ?? '-',
    max: draft.maxBet ?? '-',
    days: draft.graceDays ?? '-',
  });
});
</script>

<template>
  <EditorHistoryChoice
    :label="$t('enhancedTopic.guessEditor.label')"
    :question="draft.question"
    :options="draft.options"
    :deadline="draft.deadline"
    :summary="summary"
  >
    <template #deadline="{ time }">{{ $t('enhancedTopic.guessEditor.deadline') }} {{ time }}</template>
  </EditorHistoryChoice>
</template>
