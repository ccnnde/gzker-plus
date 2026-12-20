<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { BOUNTY_DAYS, BOUNTY_PRESETS, MAX_BOUNTY_AMOUNT, MIN_BOUNTY_AMOUNT } from '@/utils/topic-addons';

import type { FormItemInstance } from 'element-plus';
import type { TopicBountyDraft } from '@/types';

interface Props {
  balance?: number;
}

const props = defineProps<Props>();

const bounty = defineModel<TopicBountyDraft>({ required: true });
const amountField = ref<FormItemInstance>();
let amountChecked = false;

const presetPointerFocus = ref(false);
const presetPopperOptions = {
  modifiers: [
    {
      name: 'computeStyles',
      options: {
        adaptive: false,
      },
    },
  ],
};

const presetAmount = computed(() => {
  const amount = bounty.value.amount;

  return amount !== null && BOUNTY_PRESETS.includes(amount) ? amount : undefined;
});

const selectAmount = (value: unknown) => {
  if (typeof value === 'number') {
    amountChecked = true;
    bounty.value.amount = value;
  }
};

const validateAmount = () => {
  amountField.value?.validate('change').catch(() => {
    // 由表单项展示余额和金额错误。
  });
};

const validateAmountOnBlur = () => {
  if (!amountChecked && bounty.value.amount === null) {
    return;
  }

  amountChecked = true;
  validateAmount();
};

watch(
  () => {
    return [props.balance, bounty.value.amount] as const;
  },
  () => {
    if (amountChecked || amountField.value?.validateState === 'error') {
      validateAmount();
    }
  },
);
</script>

<template>
  <section class="topic-bounty-editor">
    <div class="topic-bounty-editor-fields">
      <ElFormItem
        ref="amountField"
        class="topic-bounty-editor-amount"
        prop="points.amount"
        label-position="top"
        :label="$t('enhancedTopic.bountyEditor.amount')"
      >
        <div class="topic-bounty-editor-presets">
          <ElInputNumber
            v-model="bounty.amount"
            align="left"
            :min="MIN_BOUNTY_AMOUNT"
            :max="MAX_BOUNTY_AMOUNT"
            :controls="false"
            :aria-label="$t('enhancedTopic.bountyEditor.amount')"
            :validate-event="false"
            @blur="validateAmountOnBlur"
          />
          <ElSelect
            :class="['topic-bounty-editor-preset-select', { 'topic-bounty-editor-preset-pointer': presetPointerFocus }]"
            placement="bottom-end"
            :fallback-placements="['top-end']"
            :popper-options="presetPopperOptions"
            :model-value="presetAmount"
            :placeholder="$t('enhancedTopic.bounty.points')"
            :aria-label="$t('enhancedTopic.bounty.points')"
            :data-label="$t('enhancedTopic.bounty.points')"
            :validate-event="false"
            @pointerdown="presetPointerFocus = true"
            @keydown="presetPointerFocus = false"
            @blur="presetPointerFocus = false"
            @update:model-value="selectAmount"
          >
            <template #label>{{ $t('enhancedTopic.bounty.points') }}</template>
            <ElOption
              v-for="amount in BOUNTY_PRESETS"
              :key="amount"
              :label="`${amount} ${$t('enhancedTopic.bounty.points')}`"
              :value="amount"
              :disabled="balance !== undefined && amount > balance"
            />
          </ElSelect>
        </div>
      </ElFormItem>
      <ElFormItem prop="points.days" label-position="top" :label="$t('enhancedTopic.bountyEditor.duration')">
        <ElRadioGroup v-model="bounty.days" class="topic-bounty-editor-duration">
          <ElRadioButton v-for="days in BOUNTY_DAYS" :key="days" :value="days">
            {{ $t('enhancedTopic.bountyEditor.days', { days }, days) }}
          </ElRadioButton>
        </ElRadioGroup>
      </ElFormItem>
    </div>
    <p class="topic-bounty-editor-hint">{{ $t('enhancedTopic.bountyEditor.rules') }}</p>
  </section>
</template>

<style lang="scss" scoped>
.topic-bounty-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.topic-bounty-editor-presets {
  display: flex;
  width: 100%;
  min-width: 0;

  :deep(.el-input-number) {
    flex: 1;
    min-width: 0;

    &:focus-within {
      z-index: 1;
    }
  }

  :deep(.el-input__wrapper) {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }
}

.topic-bounty-editor-fields {
  display: flex;
  flex-wrap: wrap;
  gap: var(--topic-editor-field-gap) var(--topic-editor-column-gap);
  align-items: flex-end;

  :deep(.el-form-item) {
    width: 208px;
    min-width: 0;
    max-width: 100%;
    margin-bottom: 0;
  }

  :deep(.el-form-item__error) {
    position: static;
    flex-basis: 100%;
    line-height: 1.4;
  }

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

.topic-bounty-editor-amount :deep(.el-form-item__error) {
  position: absolute;
  top: calc(var(--el-component-size) + 2px);
  padding-top: 0;
  line-height: 12px;
}

.topic-bounty-editor-hint {
  margin: auto 0 0;
  font-size: var(--el-font-size-small);
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.topic-bounty-editor-preset-select {
  --topic-bounty-editor-preset-spacing: 8px;

  display: grid;
  width: max-content;
  margin-inline-start: -1px;

  &::before {
    grid-area: 1 / 1;
    padding-inline: var(--topic-bounty-editor-preset-spacing) calc(2 * var(--topic-bounty-editor-preset-spacing) + 1em);
    font-size: var(--el-font-size-base);
    visibility: hidden;
    content: attr(data-label);
  }

  :deep(.el-select__wrapper) {
    grid-area: 1 / 1;
    gap: var(--topic-bounty-editor-preset-spacing);
    padding-inline: var(--topic-bounty-editor-preset-spacing);
    background: var(--el-fill-color-light);
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  &.topic-bounty-editor-preset-pointer :deep(.el-select__wrapper.is-focused) {
    box-shadow: 0 0 0 1px var(--el-border-color) inset;
  }
}

.topic-bounty-editor-duration {
  width: 100%;
}
</style>
