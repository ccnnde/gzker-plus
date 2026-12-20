<script setup lang="ts">
import { nextTick, ref } from 'vue';

import { MAX_POLL_OPTION_LENGTH, MAX_POLL_QUESTION_LENGTH, MIN_POLL_OPTIONS } from '@/utils/topic-poll-editor';

import type { ElInput } from 'element-plus';

interface Props {
  messages: string;
  maxOptions: number;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  removeOption: [index: number];
  validateField: [field: string];
}>();
const question = defineModel<string>('question', { required: true });
const options = defineModel<string[]>('options', { required: true });
const questionInput = ref<InstanceType<typeof ElInput>>();
const fieldsRoot = ref<HTMLElement>();

const addOption = async () => {
  if (options.value.length >= props.maxOptions) {
    return;
  }

  options.value.push('');

  await nextTick();
  fieldsRoot.value?.querySelector<HTMLInputElement>('.topic-choice-fields-option:last-child input')?.focus();
};

const focusQuestion = () => {
  questionInput.value?.focus();
};

defineExpose({ focusQuestion });

const removeOption = (index: number) => {
  if (options.value.length <= MIN_POLL_OPTIONS) {
    return;
  }

  options.value.splice(index, 1);
  emit('removeOption', index);
};
</script>

<template>
  <div ref="fieldsRoot" class="topic-choice-fields">
    <ElFormItem class="topic-choice-fields-question" prop="choice.question">
      <ElInput
        ref="questionInput"
        v-model="question"
        :placeholder="$t(`${messages}.question`)"
        :aria-label="$t(`${messages}.question`)"
        :maxlength="MAX_POLL_QUESTION_LENGTH"
        :validate-event="false"
        @blur="emit('validateField', 'question')"
      />
    </ElFormItem>
    <ElFormItem class="topic-choice-fields-options-field" prop="choice.options">
      <div class="topic-choice-fields-options">
        <div v-for="(_, index) in options" :key="index" class="topic-choice-fields-option">
          <ElFormItem class="topic-choice-fields-option-field" :prop="`choice.options.${index}`">
            <ElInput
              v-model="options[index]"
              class="topic-choice-fields-option-input"
              :aria-label="$t('enhancedTopic.pollEditor.option', { index: index + 1 })"
              :maxlength="MAX_POLL_OPTION_LENGTH"
              :placeholder="$t('enhancedTopic.pollEditor.option', { index: index + 1 })"
              :validate-event="false"
              @blur="emit('validateField', `options.${index}`)"
            />
          </ElFormItem>
          <ElButton
            class="topic-choice-fields-option-remove"
            type="danger"
            link
            :aria-label="$t('common.delete')"
            :disabled="options.length <= MIN_POLL_OPTIONS"
            @click="removeOption(index)"
          >
            <un-i-mdi-trash-can-outline aria-hidden="true" />
          </ElButton>
        </div>
      </div>
    </ElFormItem>
    <div class="topic-choice-fields-add">
      <ElButton
        class="topic-choice-fields-add-button"
        :disabled="options.length >= props.maxOptions"
        @click="addOption"
      >
        {{ $t('enhancedTopic.pollEditor.addOption') }}
      </ElButton>
      <span class="topic-choice-fields-hint">{{ $t(`${messages}.optionsHint`) }}</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.topic-choice-fields {
  display: flex;
  flex-direction: column;
}

.topic-choice-fields-hint {
  margin: 0;
  font-size: var(--el-font-size-small);
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.topic-choice-fields-question,
.topic-choice-fields-options-field,
.topic-choice-fields-option-field {
  --el-form-item-margin-bottom: var(--topic-editor-field-gap);
}

.topic-choice-fields-question :deep(.el-form-item__error),
.topic-choice-fields-options-field :deep(.el-form-item__error) {
  position: absolute;
  top: calc(100% + 2px);
  padding-top: 0;
  line-height: 14px;
}

.topic-choice-fields-option-field {
  flex: 1;
  min-width: 0;
  margin-bottom: 0;
}

.topic-choice-fields-options {
  display: flex;
  flex-direction: column;
  gap: var(--topic-editor-field-gap);
  width: 100%;
}

.topic-choice-fields-option {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}

.topic-choice-fields-option-input {
  width: 100%;
}

.topic-choice-fields-option-remove {
  flex: none;
  height: var(--el-component-size);
  padding: 0;
  font-size: 18px;
}

.topic-choice-fields-add {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  align-items: center;

  .topic-choice-fields-hint {
    flex: 1;
    min-width: 120px;
    margin-top: 0;
  }
}

.topic-choice-fields-add-button {
  flex: none;
  color: var(--el-text-color-regular);
  background-color: transparent;
  border: 1px solid var(--el-border-color);

  &:hover,
  &:focus-visible {
    color: var(--el-color-primary);
    background-color: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary);
  }

  &.is-disabled,
  &.is-disabled:hover {
    color: var(--el-text-color-disabled);
    background-color: transparent;
    border-color: var(--el-border-color-lighter);
  }
}
</style>
