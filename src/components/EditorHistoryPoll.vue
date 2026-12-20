<script setup lang="ts">
import { computed } from 'vue';

import { t } from '@/i18n';

import EditorHistoryChoice from './EditorHistoryChoice.vue';

import type { TopicPollDraft } from '@/types';

interface Props {
  draft: TopicPollDraft;
}

const props = defineProps<Props>();

const resultLabels = computed(() => {
  return {
    always: t('enhancedTopic.pollEditor.always'),
    after_vote: t('enhancedTopic.poll.resultsAfterVote'),
    after_close: t('enhancedTopic.poll.resultsAfterClose'),
  };
});

const summary = computed(() => {
  const draft = props.draft;

  return [
    resultLabels.value[draft.results] || '-',
    t(draft.public ? 'enhancedTopic.pollHistory.public' : 'enhancedTopic.pollHistory.private'),
    t(draft.revote ? 'enhancedTopic.pollEditor.revote' : 'enhancedTopic.pollHistory.revoteDisabled'),
  ].join(' · ');
});
</script>

<template>
  <EditorHistoryChoice
    :label="$t('enhancedTopic.pollHistory.label')"
    :question="draft.question"
    :options="draft.options"
    :deadline="draft.deadline"
    :summary="summary"
  >
    <template #deadline="{ time }">
      {{ $t('enhancedTopic.pollHistory.maxChoices', { count: draft.maxChoices }) }}
      · {{ $t('enhancedTopic.poll.deadline', { time }) }}
    </template>
  </EditorHistoryChoice>
</template>
