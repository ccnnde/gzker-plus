<script setup lang="ts">
import { ref } from 'vue';
import { useEventListener } from '@vueuse/core';

import { topicDeadlinePopperOptions, topicEditorPopperOptions, useTopicDeadline } from '@/composables/topic-deadline';
import { MAX_POLL_DURATION_MS, MAX_POLL_OPTIONS, MIN_POLL_DURATION_MS } from '@/utils/topic-poll-editor';

import TopicChoiceFields from './TopicChoiceFields.vue';

import type { ElSelect } from 'element-plus';
import type { TopicPollDraft } from '@/types';

const emit = defineEmits<{
  removeOption: [index: number];
  validateField: [field: string];
}>();
const draft = defineModel<TopicPollDraft>({ required: true });
const choiceFields = ref<InstanceType<typeof TopicChoiceFields>>();
const editorRoot = ref<HTMLElement>();

const {
  deadlineField,
  deadlinePicker,
  datePickerVisible,
  disabledDate,
  disabledHours,
  disabledMinutes,
  updateDeadline,
} = useTopicDeadline(draft, editorRoot, {
  minDuration: MIN_POLL_DURATION_MS,
  maxDuration: MAX_POLL_DURATION_MS,
});

const maxChoicesSelect = ref<InstanceType<typeof ElSelect>>();
const resultsSelect = ref<InstanceType<typeof ElSelect>>();
const maxChoicesVisible = ref(false);
const resultsVisible = ref(false);

useEventListener(
  () => {
    return editorRoot.value?.closest('.el-scrollbar__wrap');
  },
  'scroll',
  () => {
    const scrollArea = editorRoot.value?.closest('.el-scrollbar__wrap');

    if (!scrollArea) {
      return;
    }

    const scrollRect = scrollArea.getBoundingClientRect();
    const pickers = [
      {
        visible: maxChoicesVisible.value,
        element: maxChoicesSelect.value?.$el as HTMLElement | undefined,
        close: () => {
          maxChoicesSelect.value?.blur();
        },
      },
      {
        visible: resultsVisible.value,
        element: resultsSelect.value?.$el as HTMLElement | undefined,
        close: () => {
          resultsSelect.value?.blur();
        },
      },
    ];

    for (const picker of pickers) {
      if (!picker.visible || !picker.element) {
        continue;
      }

      const rect = picker.element.getBoundingClientRect();

      if (rect.bottom <= scrollRect.top || rect.top >= scrollRect.bottom) {
        picker.close();
      }
    }
  },
);

const removeOption = (index: number) => {
  draft.value.maxChoices = Math.min(draft.value.maxChoices, draft.value.options.length);
  emit('removeOption', index);
};

const focusQuestion = () => {
  choiceFields.value?.focusQuestion();
};

defineExpose({ focusQuestion });
</script>

<template>
  <div ref="editorRoot" class="topic-poll-editor">
    <TopicChoiceFields
      ref="choiceFields"
      v-model:question="draft.question"
      v-model:options="draft.options"
      messages="enhancedTopic.pollEditor"
      :max-options="MAX_POLL_OPTIONS"
      @remove-option="removeOption"
      @validate-field="emit('validateField', $event)"
    />
    <div class="topic-poll-editor-settings">
      <ElFormItem prop="choice.maxChoices" label-position="top" :label="$t('enhancedTopic.pollEditor.maxChoices')">
        <ElSelect
          ref="maxChoicesSelect"
          v-model="draft.maxChoices"
          placement="top-start"
          :popper-options="topicEditorPopperOptions"
          :validate-event="false"
          @change="emit('validateField', 'maxChoices')"
          @visible-change="maxChoicesVisible = $event"
        >
          <ElOption
            v-for="count in draft.options.length"
            :key="count"
            :label="
              count === 1
                ? $t('enhancedTopic.pollEditor.singleChoice')
                : $t('enhancedTopic.pollEditor.choiceCount', { count })
            "
            :value="count"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem
        ref="deadlineField"
        prop="choice.deadline"
        label-position="top"
        :label="$t('enhancedTopic.pollEditor.deadline')"
      >
        <ElDatePicker
          ref="deadlinePicker"
          :model-value="draft.deadline"
          type="datetime"
          format="YYYY-MM-DD HH:mm"
          time-format="HH:mm"
          value-format="YYYY-MM-DD[T]HH:mm"
          placement="top-start"
          popper-class="topic-deadline-picker"
          :popper-options="topicDeadlinePopperOptions"
          :clearable="false"
          :show-now="false"
          :editable="false"
          :disabled-date="disabledDate"
          :disabled-hours="disabledHours"
          :disabled-minutes="disabledMinutes"
          :validate-event="false"
          @update:model-value="updateDeadline"
          @change="emit('validateField', 'deadline')"
          @visible-change="datePickerVisible = $event"
        />
      </ElFormItem>
      <ElFormItem prop="choice.results" label-position="top" :label="$t('enhancedTopic.pollEditor.results')">
        <ElSelect
          ref="resultsSelect"
          v-model="draft.results"
          placement="top-start"
          :popper-options="topicEditorPopperOptions"
          :validate-event="false"
          @change="emit('validateField', 'results')"
          @visible-change="resultsVisible = $event"
        >
          <ElOption value="always" :label="$t('enhancedTopic.pollEditor.always')" />
          <ElOption value="after_vote" :label="$t('enhancedTopic.pollEditor.afterVote')" />
          <ElOption value="after_close" :label="$t('enhancedTopic.pollEditor.afterClose')" />
        </ElSelect>
      </ElFormItem>
    </div>
    <div class="topic-poll-editor-switches">
      <ElCheckbox v-model="draft.public">{{ $t('enhancedTopic.pollEditor.public') }}</ElCheckbox>
      <ElCheckbox v-model="draft.revote">{{ $t('enhancedTopic.pollEditor.revote') }}</ElCheckbox>
      <p class="topic-poll-editor-hint">{{ $t('enhancedTopic.pollEditor.privacyHint') }}</p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.topic-poll-editor {
  display: flex;
  flex-direction: column;
  container-type: inline-size;
}

.topic-poll-editor-hint {
  margin: 0;
  font-size: var(--el-font-size-small);
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.topic-poll-editor-settings {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;

  :deep(.el-form-item) {
    margin-bottom: 16px;
  }

  :deep(.el-form-item__error) {
    top: calc(100% + 2px);
    padding-top: 0;
  }

  :deep(.el-date-editor) {
    width: 100%;
  }

  @container (max-width: 460px) {
    grid-template-columns: 1fr;
  }
}

.topic-poll-editor-switches {
  display: flex;
  flex-direction: column;
  gap: 10px;

  :deep(.el-checkbox) {
    align-items: flex-start;
    align-self: flex-start;
    height: auto;
    margin: 0;
  }

  :deep(.el-checkbox__label) {
    line-height: 1.5;
    white-space: normal;
  }

  :deep(.el-checkbox__input) {
    margin-top: calc((1.5em - var(--el-checkbox-input-height)) / 2);
  }
}
</style>
