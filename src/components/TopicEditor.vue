<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { cloneDeep, debounce } from 'lodash-es';

import { useClickModal } from '@/composables/click-modal';
import { useDialogFullscreen } from '@/composables/dialog-fullscreen';
import { useRequest } from '@/composables/request';
import { useStorageStore } from '@/stores/storage';
import { t } from '@/i18n';
import { createTopic, getNodeList, modifyTopic } from '@/api';
import { isGlobalLoadingVisible } from '@/utils';
import {
  EditHistoryType,
  getTopicCreateHistoryId,
  getTopicModifyHistoryId,
  saveEditHistory,
} from '@/utils/edit-history';
import { convertWeiboEmojiToImg, convertWeiboImgToEmoji } from '@/utils/emoji';
import { createGuessDraft, createPollDraft } from '@/utils/topic-poll-editor';
import { DialogType } from '@/constants';

import TopicEditorPanel from './TopicEditorPanel.vue';

import type { CascaderNode, CascaderProps, DialogBeforeCloseFn } from 'element-plus';
import type { EditHistoryItem, TopicAddonMode, TopicEditData, TopicForm, TreeNode } from '@/types';

interface Props {
  inlineTarget?: HTMLElement | null;
}

defineProps<Props>();

const emit = defineEmits<{
  sended: [];
  editModeChange: [editing: boolean];
  editFullscreenChange: [fullscreen: boolean];
}>();

let editedTopicId: string;
let refreshAfterCreate = true;

const topicForm = reactive<TopicForm>({
  node: '',
  title: '',
  content: '',
});

const changeMode = (mode: TopicAddonMode) => {
  topicForm.mode = mode;

  if (mode === 'poll') {
    topicForm.poll ??= createPollDraft();
  } else if (mode === 'guess') {
    topicForm.guess ??= createGuessDraft();
  } else if (mode === 'bounty') {
    topicForm.bounty ??= {
      amount: 5,
      days: 1,
    };
  }

  if (topicForm.poll) {
    topicForm.poll.enabled = mode === 'poll';
  }
};

const isAddContent = ref(true);
const editData = ref<TopicEditData>();
const editorVisible = ref(false);
const reserveScrollbarSpace = ref(false);
const { closeOnClickModal } = useClickModal(DialogType.TopicEditor);
const editorPanel = ref<InstanceType<typeof TopicEditorPanel> | null>(null);
const {
  dialogFullscreen,
  dialogFullscreenClass,
  dialogFullscreenStyle,
  toggleDialogFullscreen,
  resetDialogFullscreen,
} = useDialogFullscreen(() => {
  nextTick(() => {
    editorPanel.value?.refreshEditor();
  });
});
const nodeList = ref<TreeNode[]>([]);

const cascaderProps: CascaderProps = {
  expandTrigger: 'hover',
  emitPath: false,
};

const filterNode = (node: CascaderNode, keyword: string) => {
  return node.text.toLowerCase().includes(keyword.toLowerCase());
};

const editorTitle = computed(() => {
  return isAddContent.value ? t('enhancedTopic.createTopic') : t('enhancedTopic.editTopic');
});

const showEmbeddedEditor = computed(() => {
  return editorVisible.value && !isAddContent.value;
});

const showEditorDialog = computed(() => {
  return editorVisible.value && isAddContent.value;
});

const prepareEditorPanel = () => {
  nextTick(() => {
    editorPanel.value?.prepareEditor();

    if (showEmbeddedEditor.value) {
      editorPanel.value?.focusTitle();
    }
  });
};

const focusCreateTitle = () => {
  // 等弹窗默认聚焦完成后再聚焦标题，避免焦点切换触发校验。
  requestAnimationFrame(() => {
    if (showEditorDialog.value) {
      editorPanel.value?.focusTitle();
    }
  });
};

const openCreateEditor = async (node: string, shouldRefreshAfterCreate: boolean, mode: TopicAddonMode) => {
  if (editorVisible.value) {
    closeEditor();
  }

  isAddContent.value = true;
  editData.value = undefined;
  refreshAfterCreate = shouldRefreshAfterCreate;
  editHistoryId = '';
  topicForm.node = node;
  changeMode(mode);
  topicForm.title = '';
  topicForm.content = '';
  resetDialogFullscreen();

  reserveScrollbarSpace.value = window.innerWidth > document.body.clientWidth;
  editorVisible.value = true;

  prepareEditorPanel();
  await nextTick(); // 等待初始化表单触发的监听执行完毕，再开始记录用户编辑。
  generateEditHistoryId();

  if (!nodeList.value.length) {
    nodeList.value = await getNodeList();
  }
};

const openEditEditor = (topicId: string, topicDetail: TopicEditData) => {
  if (editorVisible.value) {
    closeEditor();
  }

  isAddContent.value = false;
  editedTopicId = topicId;
  editHistoryId = '';
  resetDialogFullscreen();
  editData.value = cloneDeep(topicDetail);
  topicForm.title = topicDetail.title;
  topicForm.content = convertWeiboImgToEmoji(topicDetail.content);
  topicForm.poll = cloneDeep(topicDetail.poll);
  editorVisible.value = true;
  emit('editModeChange', true);

  setTimeout(() => {
    generateEditHistoryId();
  }, 300);

  prepareEditorPanel();
};

const { isLoading, handleRequest } = useRequest();

const sendTopic = async () => {
  const valid = await editorPanel.value?.validate();

  if (!valid || isLoading.value) {
    return;
  }

  handleRequest(async () => {
    const content = convertWeiboEmojiToImg(topicForm.content);

    if (isAddContent.value) {
      const shouldRefresh = refreshAfterCreate;
      await createTopic({
        ...topicForm,
        content,
      });

      ElMessage.success({
        message: t('enhancedTopic.topicContentIsUnderReview'),
        onClose: () => {
          if (shouldRefresh) {
            window.location.reload();
          }
        },
      });
    } else {
      let poll = topicForm.poll;

      if (editData.value?.pollLocked) {
        poll = undefined;
      } else if (poll) {
        poll = {
          ...poll,
          enabled: editData.value?.pollRequired || poll.enabled,
          revision: editData.value?.poll?.revision,
        };
      }

      await modifyTopic(editedTopicId, {
        ...topicForm,
        content,
        poll,
      });
      emit('sended');
      ElMessage.success(t('enhancedTopic.editTopicSuccessful'));
    }

    closeEditor();
  });
};

const closeEditor = () => {
  if (!editorVisible.value) {
    return;
  }

  const wasAddContent = isAddContent.value;
  updateEditHistory.flush();
  editorPanel.value?.hideAllSubMenu();
  editorVisible.value = false;
  editHistoryId = '';

  if (!wasAddContent) {
    emit('editModeChange', false);
    emit('editFullscreenChange', false);
  }

  topicForm.node = '';
  topicForm.title = '';
  topicForm.content = '';
  topicForm.mode = undefined;
  topicForm.guess = undefined;
  topicForm.bounty = undefined;
  topicForm.poll = undefined;
  editData.value = undefined;
  resetDialogFullscreen();
};

const handleEditorBeforeClose: DialogBeforeCloseFn = (done) => {
  if (isGlobalLoadingVisible() || editorPanel.value?.isEmojiPickerVisible()) {
    return;
  }

  done();
};

const handleToggleFullscreen = () => {
  toggleDialogFullscreen();

  if (!isAddContent.value) {
    emit('editFullscreenChange', dialogFullscreen.value);
  }
};

const storage = useStorageStore();
let editHistoryId = '';

const editorHistoryType = computed<EditHistoryType>(() => {
  return isAddContent.value ? EditHistoryType.TopicCreate : EditHistoryType.TopicModify;
});

watch(
  () => {
    return [topicForm.title, topicForm.content, topicForm.poll, topicForm.mode, topicForm.bounty, topicForm.guess];
  },
  () => {
    if (!editHistoryId) {
      return;
    }

    updateEditHistory(editHistoryId, cloneDeep(topicForm));
  },
  { deep: true },
);

const generateEditHistoryId = () => {
  const loginUserId = storage.settings?.loginUserId as string;

  if (isAddContent.value) {
    editHistoryId = getTopicCreateHistoryId(loginUserId);
  } else {
    editHistoryId = getTopicModifyHistoryId(loginUserId, editedTopicId);
  }
};

const updateEditHistory = debounce((historyId: string, data: Partial<TopicForm>) => {
  saveEditHistory(historyId, data);
}, 200);

const importEditHistory = async (data: EditHistoryItem) => {
  const { id, title, content } = data;
  const isSameTopic = data.topicId === editedTopicId;
  const canRestorePoll = editData.value?.allowPoll || (editData.value?.pollRequired && isSameTopic);

  updateEditHistory.flush();
  editHistoryId = '';

  if (isAddContent.value) {
    topicForm.poll = cloneDeep(data.poll);
    topicForm.guess = cloneDeep(data.guess);
    topicForm.bounty = cloneDeep(data.bounty);
    changeMode(data.mode ?? (data.poll?.enabled ? 'poll' : 'none'));

    if (topicForm.poll) {
      delete topicForm.poll.revision;
    }
  } else if (data.poll && !editData.value?.pollLocked && canRestorePoll) {
    topicForm.poll = {
      ...cloneDeep(data.poll),
      enabled: editData.value?.pollRequired || data.poll.enabled,
      revision: editData.value?.poll?.revision,
    };
  }

  if (title !== undefined) {
    topicForm.title = title;
  }

  if (content !== undefined) {
    topicForm.content = content;
    editorPanel.value?.setContent(content);
  }

  await nextTick();
  editorPanel.value?.clearValidation();

  if (!isAddContent.value && !isSameTopic) {
    generateEditHistoryId();
  } else {
    editHistoryId = id;
  }
};

defineExpose({
  openCreateEditor,
  openEditEditor,
  closeEditor,
  isEmojiPickerVisible: () => editorPanel.value?.isEmojiPickerVisible(),
});
</script>

<template>
  <Teleport v-if="showEmbeddedEditor && inlineTarget" :to="inlineTarget">
    <div :class="['topic-editor-container', dialogFullscreenClass]">
      <TopicEditorPanel
        ref="editorPanel"
        v-model:title="topicForm.title"
        v-model:content="topicForm.content"
        v-model:poll="topicForm.poll"
        :allow-poll="editData?.allowPoll"
        :poll-required="editData?.pollRequired"
        :poll-locked="editData?.pollLocked"
        :editor-title="editorTitle"
        :editor-history-type="editorHistoryType"
        :loading="isLoading"
        show-header
        @close="closeEditor"
        @submit="sendTopic"
        @import-history="importEditHistory"
        @toggle-fullscreen="handleToggleFullscreen"
      />
    </div>
  </Teleport>
  <ElDialog
    v-if="showEditorDialog"
    :model-value="showEditorDialog"
    :class="[
      'gzkp-editor-dialog',
      'gzkp-topic-editor-dialog',
      dialogFullscreenClass,
      { 'gzkp-topic-editor-dialog-scrollbar': reserveScrollbarSpace },
    ]"
    :style="dialogFullscreenStyle"
    :modal-class="isAddContent ? 'gzkp-dialog-overlay' : ''"
    :lock-scroll="false"
    :z-index="2001"
    :before-close="handleEditorBeforeClose"
    :close-on-click-modal="closeOnClickModal"
    :transition="{ name: 'gzkp-topic-editor-dialog', css: false }"
    align-center
    append-to-body
    @update:model-value="!$event && closeEditor()"
    @open-auto-focus="focusCreateTitle"
  >
    <template #header="{ titleId, titleClass }">
      <div class="topic-editor-header">
        <span :id="titleId" :class="titleClass">{{ editorTitle }}</span>
        <ElCascader
          v-if="isAddContent"
          v-model="topicForm.node"
          :options="nodeList"
          :props="cascaderProps"
          :filter-method="filterNode"
          filterable
          size="large"
        />
      </div>
    </template>
    <TopicEditorPanel
      ref="editorPanel"
      v-model:title="topicForm.title"
      v-model:content="topicForm.content"
      v-model:poll="topicForm.poll"
      :mode="topicForm.mode"
      :node="topicForm.node"
      :bounty="topicForm.bounty"
      :guess="topicForm.guess"
      :editor-title="editorTitle"
      :editor-history-type="editorHistoryType"
      :loading="isLoading"
      @change-mode="changeMode"
      @close="closeEditor"
      @submit="sendTopic"
      @import-history="importEditHistory"
      @toggle-fullscreen="handleToggleFullscreen"
    />
  </ElDialog>
</template>

<style lang="scss">
// 直接锁定根元素，避免 Element Plus 重复补偿滚动条空间。
html:has(.gzkp-topic-editor-dialog) {
  overflow: hidden;
}

.gzkp-topic-editor-dialog {
  --topic-editor-panel-inset: var(--el-dialog-padding-primary);

  width: clamp(45%, 940px, 90%);
  height: 540px;
  padding-inline: 0;

  .el-dialog__header {
    padding-inline: var(--topic-editor-panel-inset);
  }

  .el-dialog__body {
    padding-inline: 0;
    padding-bottom: var(--gzkp-topic-padding);
  }
}

.topic-editor-container {
  --topic-editor-panel-inset: var(--gzkp-topic-padding);

  height: 100%;
  padding-block: var(--gzkp-topic-padding);
}
</style>

<style lang="scss" scoped>
.topic-editor-header {
  display: flex;
  align-items: center;

  & > span {
    margin-right: 10px;
  }

  :deep(.el-cascader) {
    .el-input__icon::before {
      display: none;
    }
  }
}
</style>
