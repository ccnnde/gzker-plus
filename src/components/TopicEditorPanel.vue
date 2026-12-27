<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ElInput } from 'element-plus';

import { useContentEditor } from '@/composables/content-editor';
import { t } from '@/i18n';
import { getTopicBalance } from '@/api';
import type { EditHistoryType } from '@/utils/edit-history';
import { formatPointBalance, getPointErrors, MAX_BOUNTY_AMOUNT, MIN_BOUNTY_AMOUNT } from '@/utils/topic-addons';
import { createPollDraft, getChoiceErrors } from '@/utils/topic-poll-editor';

import ContentEditor from './ContentEditor.vue';
import EmojiPicker from './EmojiPicker.vue';
import TopicBountyEditor from './TopicBountyEditor.vue';
import TopicGuessEditor from './TopicGuessEditor.vue';
import TopicPollEditor from './TopicPollEditor.vue';
import WeiboEmojiPicker from './WeiboEmojiPicker.vue';

import type { ElScrollbar, FormInstance, FormItemRule, FormRules } from 'element-plus';
import type { EditHistoryItem, TopicAddonMode, TopicBountyDraft, TopicGuessDraft, TopicPollDraft } from '@/types';

interface Props {
  mode?: TopicAddonMode;
  node?: string;
  bounty?: TopicBountyDraft;
  guess?: TopicGuessDraft;
  allowPoll?: boolean;
  pollRequired?: boolean;
  pollLocked?: boolean;
  editorTitle: string;
  editorHistoryType: EditHistoryType;
  loading: boolean;
  showHeader?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showHeader: false,
});

const emit = defineEmits<{
  changeMode: [mode: TopicAddonMode];
  close: [];
  submit: [];
  importHistory: [data: EditHistoryItem];
  toggleFullscreen: [];
}>();
const title = defineModel<string>('title', { required: true });
const content = defineModel<string>('content', { required: true });
const poll = defineModel<TopicPollDraft>('poll');
const pollEditor = ref<InstanceType<typeof TopicPollEditor>>();
const guessEditor = ref<InstanceType<typeof TopicGuessEditor>>();
const tools = ref<HTMLDivElement>();

const hasPoll = computed(() => {
  return props.pollRequired || !!poll.value?.enabled;
});

const activeGuess = computed(() => {
  return props.mode === 'guess' ? props.guess : undefined;
});
const activeBounty = computed(() => {
  return props.mode === 'bounty' ? props.bounty : undefined;
});
const activePoll = computed(() => {
  const enabled = props.mode !== 'guess' && poll.value?.enabled && !props.pollLocked;

  return enabled ? poll.value : undefined;
});
const choice = computed(() => {
  return activeGuess.value ?? activePoll.value;
});

const points = computed(() => {
  return activeGuess.value ?? activeBounty.value;
});

const expanded = computed(() => {
  return !!choice.value || !!points.value;
});

const optionalText = computed(() => {
  return hasPoll.value || props.mode === 'guess';
});

const titlePlaceholder = computed(() => {
  if (props.mode === 'guess') {
    return t('enhancedTopic.guessEditor.optionalTitle');
  }

  return hasPoll.value ? t('enhancedTopic.pollEditor.optionalTitle') : t('enhancedTopic.topicTitle');
});

const bodyPlaceholder = computed(() => {
  if (props.mode === 'guess') {
    return t('enhancedTopic.guessEditor.optionalBody');
  }

  return hasPoll.value ? t('enhancedTopic.pollEditor.optionalBody') : t('enhancedTopic.topicBody');
});

const balance = ref<number>();
const balanceFailed = ref(false);
const retryCount = ref(0);

watch(
  [
    points,
    () => {
      return props.node;
    },
    retryCount,
  ],
  async ([draft, node], _previous, onCleanup) => {
    balance.value = undefined;
    balanceFailed.value = false;

    if (!draft || !node) {
      return;
    }

    let cancelled = false;

    onCleanup(() => {
      cancelled = true;
    });

    try {
      const mode = 'amount' in draft ? 'bounty' : 'guess';
      const available = await getTopicBalance(node, mode);

      if (!cancelled) {
        balance.value = available;
      }
    } catch {
      if (!cancelled) {
        balanceFailed.value = true;
      }
    }
  },
  { immediate: true },
);

const addonHeader = computed(() => {
  if (props.mode === 'bounty') {
    return {
      label: 'enhancedTopic.bounty.label',
      hint: t('enhancedTopic.bountyEditor.topicHint', {
        min: MIN_BOUNTY_AMOUNT,
        max: MAX_BOUNTY_AMOUNT,
      }),
      remove: 'enhancedTopic.bountyEditor.remove',
    };
  }

  if (props.mode === 'guess') {
    return {
      label: 'enhancedTopic.guessEditor.label',
      hint: t('enhancedTopic.guessEditor.topicHint'),
      remove: 'enhancedTopic.guessEditor.remove',
    };
  }

  return {
    label: 'enhancedTopic.pollHistory.label',
    hint: t('enhancedTopic.pollEditor.topicHint'),
    remove: 'enhancedTopic.pollEditor.remove',
  };
});

const pointActions = [
  {
    mode: 'bounty',
    icon: 'i-gzkp-bounty',
    label: 'enhancedTopic.bounty.label',
  },
  {
    mode: 'guess',
    icon: 'i-gzkp-guess',
    label: 'enhancedTopic.guessEditor.label',
  },
] as const;

const toggleAddon = async (mode: Exclude<TopicAddonMode, 'none'>) => {
  if (props.mode === mode) {
    emit('changeMode', 'none');
    return;
  }

  emit('changeMode', mode);
  await nextTick();

  if (mode === 'bounty') {
    const area = scrollbar.value?.wrapRef;

    if (area) {
      area.scrollTop = area.scrollHeight;
    }
  } else if (mode === 'guess') {
    guessEditor.value?.focusQuestion();
  } else {
    pollEditor.value?.focusQuestion();
  }
};

const togglePoll = async () => {
  if (props.mode) {
    await toggleAddon('poll');
    return;
  }

  if (!props.allowPoll || props.pollRequired || props.pollLocked) {
    return;
  }

  if (poll.value?.enabled) {
    removeAddon();
    return;
  }

  if (poll.value) {
    poll.value.enabled = true;
  } else {
    poll.value = createPollDraft();
  }

  await nextTick();
  pollEditor.value?.focusQuestion();
};

const removeAddon = () => {
  if (props.pollRequired || props.pollLocked) {
    return;
  }

  const activeButton = tools.value?.querySelector<HTMLButtonElement>(
    '.topic-editor-panel-addon-button[aria-pressed="true"]',
  );

  if (props.mode) {
    emit('changeMode', 'none');
  } else if (poll.value) {
    poll.value.enabled = false;
  }

  activeButton?.focus();
};

const topicFormRef = ref<FormInstance>();
const scrollbar = ref<InstanceType<typeof ElScrollbar>>();
const checkedChoiceFields = new Set<string>();

const titleInput = ref<InstanceType<typeof ElInput> | null>(null);
const topicForm = computed(() => {
  return {
    node: '',
    title: title.value,
    content: content.value,
    choice: choice.value,
    points: points.value,
  };
});

const choiceRule = (field: string): FormItemRule => {
  return {
    validator: (_rule, _value, callback) => {
      const message = choice.value ? getChoiceErrors(choice.value)[field] : undefined;
      callback(message ? new Error(message) : undefined);
    },
  };
};

const validateChoiceFields = async (fields: string[]) => {
  if (!fields.length || !choice.value) {
    return;
  }

  const draft = choice.value;
  await nextTick();

  if (draft !== choice.value) {
    return;
  }

  const paths = fields
    .filter((field) => {
      return checkedChoiceFields.has(field);
    })
    .map((field) => {
      return `choice.${field}`;
    });

  if (!paths.length) {
    return;
  }

  try {
    await topicFormRef.value?.validateField(paths);
  } catch {
    // 字段错误由 ElFormItem 显示，保留当前输入。
  }
};

const validateChoiceField = (field: string) => {
  const draft = choice.value;

  if (!draft) {
    return;
  }

  const optionIndex = field.startsWith('options.') ? Number(field.split('.')[1]) : undefined;
  const value = optionIndex === undefined ? draft.question : draft.options[optionIndex];
  const isTextField = field === 'question' || optionIndex !== undefined;

  if (!checkedChoiceFields.has(field) && (!isTextField || !value?.trim())) {
    return;
  }

  checkedChoiceFields.add(field);
  validateChoiceFields([field]);
};

const removeChoiceOption = (index: number) => {
  const fields = [...checkedChoiceFields];
  checkedChoiceFields.clear();

  for (const field of fields) {
    if (!field.startsWith('options.')) {
      checkedChoiceFields.add(field);
      continue;
    }

    const optionIndex = Number(field.split('.')[1]);

    if (optionIndex !== index) {
      checkedChoiceFields.add(`options.${optionIndex > index ? optionIndex - 1 : optionIndex}`);
    }
  }

  const optionPaths =
    topicFormRef.value?.fields
      .filter((field) => {
        return field.propString.startsWith('choice.options.');
      })
      .map((field) => {
        return field.propString;
      }) ?? [];
  topicFormRef.value?.clearValidate(optionPaths);
};

watch(
  () => {
    return [choice.value, points.value];
  },
  async () => {
    clearValidation();
    await nextTick();
    clearValidation();
  },
);

watch(
  () => {
    return [choice.value, choice.value?.options.slice()] as const;
  },
  ([draft, options], [previousDraft, previousOptions]) => {
    if (draft !== previousDraft || !options || !previousOptions) {
      return;
    }

    const fields = [...checkedChoiceFields].filter((field) => {
      return field.startsWith('options.') || field === 'options' || field === 'maxChoices';
    });
    validateChoiceFields(fields);
  },
);

watch(
  () => {
    const draft = choice.value;
    const settings = draft && 'results' in draft ? draft : undefined;

    return [draft?.question, settings?.maxChoices, draft?.deadline, settings?.results];
  },
  (values, previousValues) => {
    const fields = ['question', 'maxChoices', 'deadline', 'results'].filter((field, index) => {
      return values[index] !== previousValues[index] && checkedChoiceFields.has(field);
    });
    validateChoiceFields(fields);
  },
);

const topicRules = computed<FormRules>(() => {
  const addonRules: Record<string, FormItemRule> = {};

  if (choice.value) {
    for (const field of ['question', 'options', 'maxChoices', 'deadline', 'results']) {
      addonRules[`choice.${field}`] = choiceRule(field);
    }

    choice.value.options.forEach((_option, index) => {
      addonRules[`choice.options.${index}`] = choiceRule(`options.${index}`);
    });
  }

  if (points.value) {
    const fields = 'amount' in points.value ? ['amount', 'days'] : ['minBet', 'maxBet', 'seedAmount', 'graceDays'];

    for (const field of fields) {
      addonRules[`points.${field}`] = {
        validator: (_rule, _value, callback) => {
          const message = points.value && getPointErrors(points.value, balance.value)[field];
          callback(message ? new Error(message) : undefined);
        },
      };
    }
  }

  return {
    ...addonRules,
    title: [
      {
        required: !optionalText.value,
        message: t('enhancedTopic.topicTitleCannotBeEmpty'),
      },
      {
        min: 3,
        max: 56,
        message: t('enhancedTopic.topicTitleLengthLimit'),
      },
    ],
    content: [
      {
        required: !optionalText.value,
        message: t('enhancedTopic.topicContentCannotBeEmpty'),
      },
    ],
  };
});

const {
  contentEditor,
  emojiPicker,
  weiboEmojiPicker,
  weiboEmojiPickerStyle,
  insertEmoji,
  insertWeiboEmoji,
  refreshEditor,
  resetEditorLayout,
  showWeiboEmojiPicker,
  isEmojiPickerVisible,
} = useContentEditor();

const validateContentField = async () => {
  try {
    await topicFormRef.value?.validateField('content');
  } catch (err) {
    console.warn(err);
  }
};

const focusFirstError = async () => {
  await nextTick();

  const scrollArea = scrollbar.value?.wrapRef;
  const errorField = scrollArea?.querySelector<HTMLElement>('.el-form-item.is-error');

  if (!scrollArea || !errorField) {
    return;
  }

  const controls = errorField.querySelectorAll<HTMLElement>(
    'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), [contenteditable="true"], [role="combobox"][tabindex]:not([aria-disabled="true"])',
  );
  const control = [...controls].find((element) => {
    return element.getClientRects().length > 0;
  });
  control?.focus({ preventScroll: true });

  const field = control?.closest('.el-form-item') ?? errorField;
  const fieldRect = field.getBoundingClientRect();
  const errorRect = field.querySelector('.el-form-item__error')?.getBoundingClientRect();
  const scrollRect = scrollArea.getBoundingClientRect();
  const fieldBottom = Math.max(fieldRect.bottom, errorRect?.bottom ?? fieldRect.bottom);

  if (fieldRect.top < scrollRect.top || fieldBottom > scrollRect.bottom) {
    scrollbar.value?.scrollTo({
      top: scrollArea.scrollTop + fieldRect.top - scrollRect.top - 12,
      behavior: 'auto',
    });
  }
};

const validate = async () => {
  if (points.value && balance.value === undefined) {
    return false;
  }

  if (choice.value) {
    for (const field of ['question', 'options', 'maxChoices', 'deadline', 'results']) {
      checkedChoiceFields.add(field);
    }

    choice.value.options.forEach((_option, index) => {
      checkedChoiceFields.add(`options.${index}`);
    });
  }

  await nextTick();

  try {
    return (await topicFormRef.value?.validate()) ?? false;
  } catch {
    await focusFirstError();
    return false;
  }
};

const clearValidation = () => {
  checkedChoiceFields.clear();
  topicFormRef.value?.clearValidate();
};

const prepareEditor = () => {
  resetEditorLayout();
  clearValidation();
};

const focusTitle = () => {
  titleInput.value?.focus();
};

const hideAllSubMenu = () => {
  contentEditor.value?.hideAllSubMenu();
};

const setContent = (value: string) => {
  contentEditor.value?.setValue(value);
};

defineExpose({
  validate,
  prepareEditor,
  clearValidation,
  focusTitle,
  refreshEditor,
  hideAllSubMenu,
  setContent,
  isEmojiPickerVisible,
});
</script>

<template>
  <div class="topic-editor-panel-container">
    <div v-if="showHeader" class="topic-editor-panel-header">
      <span>{{ editorTitle }}</span>
      <button class="topic-editor-panel-close" type="button" :aria-label="$t('common.cancel')" @click="emit('close')">
        <un-i-mdi-close />
      </button>
    </div>
    <ElScrollbar
      ref="scrollbar"
      class="topic-editor-panel-scrollbar"
      :view-class="{ 'topic-editor-panel-expanded-view': expanded }"
      :view-style="{ height: expanded ? 'auto' : '100%' }"
    >
      <ElForm
        ref="topicFormRef"
        :class="['topic-editor-panel-form', { 'topic-editor-panel-expanded': expanded }]"
        :model="topicForm"
        :rules="topicRules"
        :validate-on-rule-change="false"
        size="default"
        hide-required-asterisk
        @submit.prevent
      >
        <ElFormItem prop="title" size="large">
          <ElInput ref="titleInput" v-model="title" class="topic-editor-panel-title" :placeholder="titlePlaceholder" />
        </ElFormItem>
        <ElFormItem class="topic-editor-panel-content" prop="content" size="large">
          <ContentEditor
            ref="contentEditor"
            v-model="content"
            :placeholder="bodyPlaceholder"
            :mentionable="false"
            :editor-history-type="editorHistoryType"
            @blur="validateContentField"
            @change="validateContentField"
            @import-history="emit('importHistory', $event)"
            @submit-content="emit('submit')"
            @show-emoji-picker="emojiPicker?.showPicker"
            @show-weibo-emoji-picker="showWeiboEmojiPicker"
            @toggle-fullscreen="emit('toggleFullscreen')"
          />
        </ElFormItem>
        <ElAlert
          v-if="pollLocked"
          class="topic-editor-panel-poll-locked"
          type="warning"
          :title="$t('enhancedTopic.pollEditor.locked')"
          :closable="false"
          show-icon
        />
        <section
          v-else-if="expanded"
          :key="mode"
          :class="['topic-editor-panel-addon', { 'topic-editor-panel-addon-bounty': activeBounty }]"
        >
          <div class="topic-editor-panel-addon-header">
            <div class="topic-editor-panel-addon-heading">
              <span>{{ $t(addonHeader.label) }}</span>
              <span class="topic-editor-panel-addon-hint">{{ addonHeader.hint }}</span>
              <span v-if="points" class="topic-editor-panel-addon-hint topic-editor-panel-balance">
                <template v-if="balanceFailed">
                  <span role="alert">{{ $t('enhancedTopic.addons.balanceFailed') }}</span>
                  <ElButton link type="primary" size="small" @click="retryCount++">
                    {{ $t('enhancedTopic.addons.retry') }}
                  </ElButton>
                </template>
                <span v-else role="status">{{ formatPointBalance(balance) }}</span>
              </span>
            </div>
            <ElButton v-if="mode || (allowPoll && !pollRequired)" type="danger" link @click="removeAddon">
              {{ $t(addonHeader.remove) }}
            </ElButton>
          </div>
          <div class="topic-editor-panel-addon-body">
            <TopicGuessEditor
              v-if="activeGuess"
              ref="guessEditor"
              :model-value="activeGuess"
              :balance="balance"
              @remove-option="removeChoiceOption"
              @validate-field="validateChoiceField"
            />
            <TopicPollEditor
              v-else-if="activePoll"
              ref="pollEditor"
              :model-value="activePoll"
              @remove-option="removeChoiceOption"
              @validate-field="validateChoiceField"
            />
            <TopicBountyEditor v-if="activeBounty" :model-value="activeBounty" :balance="balance" />
          </div>
        </section>
      </ElForm>
    </ElScrollbar>
    <WeiboEmojiPicker
      ref="weiboEmojiPicker"
      :style="weiboEmojiPickerStyle"
      @picked="insertWeiboEmoji"
      @hide="contentEditor?.focusEditor"
    />
    <div
      :class="[
        'topic-editor-panel-footer',
        {
          'topic-editor-panel-footer-expanded': expanded,
          'topic-editor-panel-footer-locked': pollLocked,
        },
      ]"
    >
      <div ref="tools" class="topic-editor-panel-tools">
        <EmojiPicker ref="emojiPicker" @select="insertEmoji" />
        <button
          v-if="mode || (allowPoll && !pollRequired && !pollLocked)"
          class="topic-editor-panel-addon-button"
          type="button"
          :title="$t('enhancedTopic.pollHistory.label')"
          :aria-label="$t('enhancedTopic.pollHistory.label')"
          :aria-pressed="!!poll?.enabled"
          @click="togglePoll"
        >
          <span class="i-gzkp-poll" aria-hidden="true"></span>
        </button>
        <template v-if="mode">
          <button
            v-for="action in pointActions"
            :key="action.mode"
            class="topic-editor-panel-addon-button"
            type="button"
            :title="$t(action.label)"
            :aria-label="$t(action.label)"
            :aria-pressed="mode === action.mode"
            @click="toggleAddon(action.mode)"
          >
            <span :class="action.icon" aria-hidden="true"></span>
          </button>
        </template>
      </div>
      <span>
        <ElButton @click="emit('close')">{{ $t('common.cancel') }}</ElButton>
        <ElButton
          type="primary"
          :loading="loading"
          :disabled="!!points && balance === undefined"
          @click="emit('submit')"
        >
          {{ $t('common.post') }}
        </ElButton>
      </span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use '@/styles/mixin';

.topic-editor-panel-tools {
  display: flex;
  gap: 12px;
  align-items: center;
}

.topic-editor-panel-addon-button {
  @include mixin.editor-action-icon;

  display: inline-flex;
  padding: 0;
  background: transparent;
  border: 0;

  &[aria-pressed='true'] {
    color: var(--el-color-primary);
  }
}

.topic-editor-panel-container {
  --topic-editor-panel-footer-gap: 22px;

  display: flex;
  flex-direction: column;
  height: 100%;
}

.topic-editor-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-inline: var(--topic-editor-panel-inset, 0);
  margin-bottom: var(--gzkp-topic-padding);
  font-size: var(--el-font-size-large);
  line-height: var(--el-font-line-height-primary);
  color: var(--el-text-color-primary);
}

.topic-editor-panel-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font-size: var(--el-message-close-size, 16px);
  color: var(--el-color-info);
  cursor: pointer;
  background: transparent;
  border: 0;
  outline: none;

  &:hover,
  &:focus-visible {
    color: var(--el-color-primary);
  }
}

.topic-editor-panel-addon {
  flex: none;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);

  :deep(.el-form-item__label) {
    margin-bottom: 6px;
    font-weight: var(--el-font-weight-primary);
    line-height: 1.5;
  }
}

.topic-editor-panel-addon-header {
  box-sizing: border-box;
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  padding: 4px 14px;
  border-bottom: 1px solid var(--el-border-color);
}

.topic-editor-panel-addon-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: baseline;
}

.topic-editor-panel-addon-hint {
  font-size: var(--el-font-size-small);
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.topic-editor-panel-balance {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.topic-editor-panel-addon-body {
  --topic-editor-field-gap: 18px;
  --topic-editor-column-gap: 12px;

  padding: 14px;
}

.topic-editor-panel-addon-bounty {
  display: grid;
  grid-template-rows: auto 1fr;

  .topic-editor-panel-addon-body {
    display: grid;
  }
}

.topic-editor-panel-form {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding-inline: var(--topic-editor-panel-inset, 0);
}

.topic-editor-panel-scrollbar {
  flex: 1;
  min-height: 0;
}

.topic-editor-panel-scrollbar :deep(.topic-editor-panel-expanded-view) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 100%;
}

.topic-editor-panel-title {
  --el-input-text-color: var(--el-text-color-primary);
}

.topic-editor-panel-content {
  flex: 1;
  padding-bottom: var(--topic-editor-panel-footer-gap);
  margin-bottom: 0;
  overflow: hidden;

  &.is-error :deep(.cherry) {
    background-color: var(--el-color-danger);
    border-color: var(--el-color-danger);
  }
}

.topic-editor-panel-expanded {
  height: auto;

  .topic-editor-panel-content {
    flex: 1 0 180px;
  }
}

.gzkp-topic-editor-dialog.gzkp-editor-dialog-minscreen .topic-editor-panel-expanded {
  .topic-editor-panel-content {
    flex: 0 0 156px;
  }

  .topic-editor-panel-addon {
    flex-grow: 1;
  }
}

.topic-editor-panel-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-inline: var(--topic-editor-panel-inset, 0);
}

.topic-editor-panel-footer-expanded {
  padding-top: var(--topic-editor-panel-footer-gap);
}

.topic-editor-panel-footer-locked {
  padding-top: 12px;
}

.topic-editor-panel-poll-locked {
  margin-bottom: 12px;
}
</style>
