<script setup lang="ts">
import { ref, watch } from 'vue';

import { topicDeadlinePopperOptions, useTopicDeadline } from '@/composables/topic-deadline';
import { MAX_GUESS_BET, MAX_GUESS_SEED, MIN_GUESS_BET } from '@/utils/topic-addons';
import {
  GUESS_GRACE_PRESETS,
  MAX_GUESS_DURATION_MS,
  MAX_GUESS_GRACE_DAYS,
  MAX_GUESS_OPTIONS,
  MIN_GUESS_DURATION_MS,
  MIN_GUESS_GRACE_DAYS,
} from '@/utils/topic-poll-editor';

import TopicChoiceFields from './TopicChoiceFields.vue';

import type { FormItemInstance } from 'element-plus';
import type { TopicGuessDraft } from '@/types';

interface Props {
  balance?: number;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  removeOption: [index: number];
  validateField: [field: string];
}>();
const draft = defineModel<TopicGuessDraft>({ required: true });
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
  minDuration: MIN_GUESS_DURATION_MS,
  maxDuration: MAX_GUESS_DURATION_MS,
});

const seedField = ref<FormItemInstance>();
const maxBetField = ref<FormItemInstance>();
const graceField = ref<FormItemInstance>();

const selectGraceDays = (value: string | number | boolean | undefined) => {
  if (typeof value === 'number') {
    draft.value.graceDays = value;
  }
};

watch(
  () => {
    return draft.value.graceDays;
  },
  () => {
    graceField.value?.validate('change').catch(() => {
      // 点击预设或手动输入后同步更新校验提示。
    });
  },
);

watch(
  () => {
    return draft.value.minBet;
  },
  () => {
    maxBetField.value?.validate('change').catch(() => {
      // 由表单项展示关联校验错误。
    });
  },
);

watch(
  () => {
    return [props.balance, draft.value.seedAmount] as const;
  },
  ([balance]) => {
    if (balance !== undefined) {
      seedField.value?.validate('change').catch(() => {
        // 由表单项展示余额和金额错误。
      });
    }
  },
);

const focusQuestion = () => {
  choiceFields.value?.focusQuestion();
};

defineExpose({ focusQuestion });
</script>

<template>
  <div ref="editorRoot" class="topic-guess-editor">
    <TopicChoiceFields
      ref="choiceFields"
      v-model:question="draft.question"
      v-model:options="draft.options"
      messages="enhancedTopic.guessEditor"
      :max-options="MAX_GUESS_OPTIONS"
      @remove-option="emit('removeOption', $event)"
      @validate-field="emit('validateField', $event)"
    />
    <div class="topic-guess-editor-settings">
      <ElFormItem
        ref="deadlineField"
        prop="choice.deadline"
        label-position="top"
        :label="$t('enhancedTopic.guessEditor.deadline')"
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
      <ElFormItem
        ref="seedField"
        prop="points.seedAmount"
        label-position="top"
        :label="$t('enhancedTopic.guessEditor.seed')"
      >
        <ElInputNumber v-model="draft.seedAmount" align="left" :min="0" :max="MAX_GUESS_SEED" :controls="false" />
      </ElFormItem>
      <ElFormItem prop="points.minBet" label-position="top" :label="$t('enhancedTopic.guessEditor.minBet')">
        <ElInputNumber
          v-model="draft.minBet"
          align="left"
          :min="MIN_GUESS_BET"
          :max="MAX_GUESS_BET"
          :controls="false"
        />
      </ElFormItem>
      <ElFormItem
        ref="maxBetField"
        prop="points.maxBet"
        label-position="top"
        :label="$t('enhancedTopic.guessEditor.maxBet')"
      >
        <ElInputNumber
          v-model="draft.maxBet"
          align="left"
          :min="MIN_GUESS_BET"
          :max="MAX_GUESS_BET"
          :controls="false"
        />
      </ElFormItem>
      <ElFormItem
        ref="graceField"
        class="topic-guess-editor-grace"
        prop="points.graceDays"
        label-position="top"
        :label="$t('enhancedTopic.guessEditor.graceDays')"
      >
        <ElInputNumber
          v-model="draft.graceDays"
          align="left"
          :min="MIN_GUESS_GRACE_DAYS"
          :max="MAX_GUESS_GRACE_DAYS"
          :controls="false"
          :validate-event="false"
        />
        <ElRadioGroup
          class="topic-guess-editor-presets"
          :model-value="draft.graceDays ?? undefined"
          :validate-event="false"
          @update:model-value="selectGraceDays"
        >
          <ElRadioButton v-for="days in GUESS_GRACE_PRESETS" :key="days" :value="days">
            {{ $t('enhancedTopic.bountyEditor.days', { days }, days) }}
          </ElRadioButton>
        </ElRadioGroup>
      </ElFormItem>
    </div>
    <blockquote class="topic-guess-editor-rules">
      <strong class="topic-guess-editor-rules-title">{{ $t('enhancedTopic.guessEditor.rulesTitle') }}</strong>
      <ul class="topic-guess-editor-rules-list">
        <li>{{ $t('enhancedTopic.guessEditor.rulesParticipation') }}</li>
        <li>{{ $t('enhancedTopic.guessEditor.rulesAnnouncement') }}</li>
        <li>{{ $t('enhancedTopic.guessEditor.rulesDispute') }}</li>
        <li>{{ $t('enhancedTopic.guessEditor.graceHint', { maxDays: MAX_GUESS_GRACE_DAYS }) }}</li>
        <li>{{ $t('enhancedTopic.guessEditor.rulesRefund') }}</li>
      </ul>
    </blockquote>
  </div>
</template>

<style lang="scss" scoped>
.topic-guess-editor {
  display: flex;
  flex-direction: column;
  gap: var(--topic-editor-field-gap);
  container-type: inline-size;
}

.topic-guess-editor-settings {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--topic-editor-field-gap) var(--topic-editor-column-gap);

  :deep(.el-form-item) {
    min-width: 0;
    margin-bottom: 0;
  }

  :deep(.el-form-item__error) {
    position: absolute;
    top: calc(100% + 2px);
    padding-top: 0;
    line-height: 14px;
  }

  :deep(.el-input-number) {
    width: 100%;
  }

  :deep(.el-date-editor) {
    width: 100%;
  }

  @container (max-width: 820px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @container (max-width: 380px) {
    grid-template-columns: 1fr;
  }
}

.topic-guess-editor-grace {
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;

  :deep(.el-form-item__label) {
    grid-column: 1 / -1;
  }

  :deep(.el-form-item__content) {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
    row-gap: 8px;
  }
}

.topic-guess-editor-rules {
  padding: 10px 14px;
  margin: 0;
  font-size: var(--el-font-size-small);
  line-height: 1.65;
  color: var(--el-text-color-regular);
  background: var(--el-fill-color-light);
  border-inline-start: 3px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
}

.topic-guess-editor-rules-title {
  color: var(--el-text-color-primary);
}

.topic-guess-editor-rules-list {
  display: grid;
  gap: 4px;
  padding-inline-start: 1.35em;
  margin: 4px 0 0;
  list-style: disc;
}

.topic-guess-editor-presets {
  width: 192px;
  max-width: 100%;

  :deep(.el-radio-button) {
    flex: 1;
    min-width: 0;
    margin-bottom: 0;
  }

  :deep(.el-radio-button__inner) {
    width: 100%;
    padding-inline: 0;
  }
}
</style>
