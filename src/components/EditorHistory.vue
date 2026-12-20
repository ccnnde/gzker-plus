<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';

import { useDialog } from '@/composables/dialog';
import { useScrollbar } from '@/composables/scrollbar';
import { t } from '@/i18n';
import { deleteAllEditHistoryByType, EditHistoryType, getAllEditHistoryByType } from '@/utils/edit-history';

import EditorHistoryGuess from './EditorHistoryGuess.vue';
import EditorHistoryPoll from './EditorHistoryPoll.vue';

import type { EditHistoryItem } from '@/types';

interface Props {
  editorHistoryType: EditHistoryType;
  markdownTheme: string;
  renderMarkdown: (md?: string) => string;
}

interface HistoryTypeOption {
  value: EditHistoryType;
  label: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  importHistory: [data: EditHistoryItem];
}>();

const { dialogVisible, openDialog, closeDialog } = useDialog();
const { scrollbar, scrollToTop } = useScrollbar();

const editHistoryList = ref<EditHistoryItem[]>([]);
const selectedHistoryType = ref(EditHistoryType.TopicCreate);

const historyTypeList: HistoryTypeOption[] = [
  {
    value: EditHistoryType.TopicCreate,
    label: t('enhancedTopic.createTopic'),
  },
  {
    value: EditHistoryType.TopicModify,
    label: t('enhancedTopic.editTopic'),
  },
  {
    value: EditHistoryType.ReplyCreate,
    label: t('enhancedTopic.createReply'),
  },
  {
    value: EditHistoryType.ReplyModify,
    label: t('enhancedTopic.editReply'),
  },
];

const disableImport = computed(() => {
  return selectedHistoryType.value !== props.editorHistoryType;
});

const handleHistoryTypeChange = () => {
  editHistoryList.value = getAllEditHistoryByType(selectedHistoryType.value);
  scrollToTop(false);
};

const importEditHistory = (data: EditHistoryItem) => {
  emit('importHistory', data);
  ElMessage.success(t('common.imported'));

  setTimeout(() => {
    closeDialog();
  }, 300);
};

const deleteEditHistory = (id: string, index: number) => {
  localStorage.removeItem(id);
  editHistoryList.value.splice(index, 1);
};

const deleteAllEditHistory = () => {
  deleteAllEditHistoryByType(selectedHistoryType.value);
  editHistoryList.value = [];
};

const handleDialogOpen = () => {
  selectedHistoryType.value = props.editorHistoryType;
  handleHistoryTypeChange();
  scrollbar.value?.update();
};

const handleDialogClosed = () => {
  editHistoryList.value = [];
};

defineExpose({
  openDialog,
});
</script>

<template>
  <ElDialog
    v-model="dialogVisible"
    class="gzkp-editor-history-dialog"
    :lock-scroll="false"
    :show-close="false"
    :z-index="2001"
    append-to-body
    align-center
    @open="handleDialogOpen"
    @opened="scrollbar?.handleScroll"
    @closed="handleDialogClosed"
  >
    <template #header="{ titleId, titleClass }">
      <div class="editor-history-header">
        <div class="history-header-left">
          <span :id="titleId" :class="titleClass">{{ $t('enhancedTopic.editorHistory') }}</span>
          <ElSelect v-model="selectedHistoryType" class="history-type-select" @change="handleHistoryTypeChange">
            <ElOption v-for="(item, index) in historyTypeList" :key="index" :value="item.value" :label="item.label" />
          </ElSelect>
        </div>
        <ElPopconfirm
          :title="$t('enhancedTopic.confirmDeleteAllEditHistory')"
          :width="215"
          @confirm="deleteAllEditHistory"
        >
          <template #reference>
            <ElButton type="danger">{{ $t('common.clear') }}</ElButton>
          </template>
        </ElPopconfirm>
      </div>
    </template>
    <ElScrollbar ref="scrollbar">
      <div class="editor-history-content">
        <ElTimeline>
          <TransitionGroup name="gzkp-history-list" @after-enter="scrollbar?.update" @after-leave="scrollbar?.update">
            <ElTimelineItem
              v-for="(item, index) in editHistoryList"
              :key="item.id"
              :timestamp="item.updateTime"
              type="primary"
              placement="top"
              hollow
            >
              <ElCard class="gzkp-history-card-container" body-class="gzkp-history-card-body" shadow="hover">
                <template #header>
                  <div class="history-card-header">
                    <span>
                      {{ item.uid }}
                      <span class="history-created-on">{{ $t('enhancedTopic.createdOn') }}</span>
                      {{ item.createTime }}
                    </span>
                    <span>
                      <ElPopconfirm
                        :title="$t('enhancedTopic.confirmImportEditHistory')"
                        :width="215"
                        @confirm="importEditHistory(item)"
                      >
                        <template #reference>
                          <ElButton type="info" text :disabled="disableImport">
                            {{ $t('common.import') }}
                          </ElButton>
                        </template>
                      </ElPopconfirm>
                      <ElPopconfirm
                        :title="$t('enhancedTopic.confirmDeleteEditHistory')"
                        :width="215"
                        @confirm="deleteEditHistory(item.id, index)"
                      >
                        <template #reference>
                          <ElButton type="info" text>{{ $t('common.delete') }}</ElButton>
                        </template>
                      </ElPopconfirm>
                    </span>
                  </div>
                </template>
                <template v-if="item.title !== undefined">
                  <label class="history-card-label">{{ $t('enhancedTopic.topicTitle') }}</label>
                  <p class="history-card-content">{{ item.title || '-' }}</p>
                  <label class="history-card-label">{{ $t('enhancedTopic.topicContent') }}</label>
                </template>
                <p
                  :class="`history-card-content cherry-markdown theme__${markdownTheme}`"
                  v-html="renderMarkdown(item.content) || '-'"
                ></p>
                <section v-if="item.mode === 'bounty' && item.bounty" class="editor-history-bounty">
                  <label class="history-card-label">{{ $t('enhancedTopic.bounty.label') }}</label>
                  <p class="history-card-content">
                    {{
                      $t(
                        'enhancedTopic.bountyEditor.history',
                        { amount: item.bounty.amount ?? '-', days: item.bounty.days },
                        item.bounty.days,
                      )
                    }}
                  </p>
                </section>
                <EditorHistoryGuess v-else-if="item.mode === 'guess' && item.guess" :draft="item.guess" />
                <EditorHistoryPoll
                  v-else-if="item.poll && (item.mode === 'poll' || (item.mode === undefined && item.poll.enabled))"
                  :draft="item.poll"
                />
              </ElCard>
            </ElTimelineItem>
          </TransitionGroup>
        </ElTimeline>
        <Transition name="el-fade-in">
          <ElEmpty v-show="!editHistoryList.length" class="editor-history-empty" />
        </Transition>
      </div>
    </ElScrollbar>
  </ElDialog>
</template>

<style lang="scss">
.gzkp-editor-history-dialog {
  padding: 0;
  border-radius: var(--el-border-radius-base);

  .el-dialog__header {
    padding: var(--el-dialog-padding-primary);
    margin-right: 0;
  }

  .el-dialog__body {
    padding: 0;
  }
}

.gzkp-history-list-move,
.gzkp-history-list-enter-active,
.gzkp-history-list-leave-active {
  transition: all 0.5s ease;
}

.gzkp-history-list-enter-from,
.gzkp-history-list-leave-to {
  opacity: 0;
  transform: translateX(30px);
}

.gzkp-history-list-leave-active {
  position: absolute;
}

.gzkp-history-card-container {
  background-color: transparent;
}

.gzkp-history-card-body {
  .cherry-markdown {
    ul {
      list-style: disc;

      ul {
        list-style-type: circle;

        ul {
          list-style-type: square;
        }
      }
    }
  }
}
</style>

<style lang="scss" scoped>
.editor-history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  .history-header-left {
    display: flex;
    align-items: center;
  }

  .history-type-select {
    width: 130px;
    margin-left: 10px;
  }
}

.editor-history-content {
  height: 50vh;
  padding: var(--gzkp-topic-padding) var(--el-dialog-padding-primary);

  ul {
    padding: 0;
  }
}

.editor-history-empty {
  height: 100%;
}

.history-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  button {
    height: auto;
    padding: 0;
  }
}

.history-created-on {
  color: var(--el-text-color-regular);
}

.history-card-label {
  padding-left: 5px;
  font-weight: normal;
  color: var(--el-text-color-regular);
  border-left: 3px solid var(--el-color-primary);
  border-radius: var(--el-border-radius-small);
}

.editor-history-bounty {
  margin-top: 16px;
}

.history-card-content {
  margin-bottom: 16px;
  font-size: 14px;
  line-height: 25px;

  &:last-child {
    margin-bottom: 0;
  }

  &.theme__light {
    color: var(--el-text-color-primary);
  }

  &.theme__dark {
    color: var(--el-text-color-primary);
    background-color: transparent;
  }

  :deep(img) {
    max-width: 100%;
  }

  :deep(.ch-icon) {
    vertical-align: middle;
  }
}
</style>
