<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';

import { useScrollLoad } from '@/composables/scroll-load';
import { useStorageStore } from '@/stores/storage';
import { t } from '@/i18n';
import { API_MSG, getUnreadUserMsgNum, getUserMsgList } from '@/api';
import { convertEmojiToNative } from '@/utils/emoji';
import { emitter } from '@/utils/event-bus';
import { BellStyle, INFINITE_SCROLL_LOAD_DISTANCE, OptionsKey, ReplyType } from '@/constants';
import { SELECTOR_NOT_EMOJI_IMG, SELECTOR_TOPIC_LINK } from '@/constants/selector';

import LoadError from './LoadError.vue';

import type { ObjectDirective } from 'vue';
import type { ScrollbarDirection } from 'element-plus';
import type { UserMessage } from '@/types';

const PAGE_SIZE = 36;

/**
 * 将消息内容的指定元素替换为指定文本
 * v-msg-replace:selector="[text]"
 */
const vMsgReplace: ObjectDirective<HTMLDivElement, string | undefined> = {
  mounted: (el, binding) => {
    const { value, arg } = binding;

    if (!value || !arg) {
      console.error('The value or arg of directive [v-msg-replace] is undefined');
      return;
    }

    const elementsToReplace = el.querySelectorAll(arg);

    elementsToReplace.forEach((element) => {
      const textNode = new Text(value);
      element.parentElement?.replaceChild(textNode, element);
    });
  },
};

const storage = useStorageStore();
const { options } = storeToRefs(storage);

const disableTooltip = ref(false);
const disableBadge = ref(false);
const unreadMessageNumber = ref(getUnreadUserMsgNum());

const bellTip = computed(() => {
  if (unreadMessageNumber.value === 0) {
    return t('gzkHeader.message');
  }

  return t('gzkHeader.unreadMessage', { num: unreadMessageNumber.value });
});

const bellStyle = computed(() => {
  if (!options.value) {
    return BellStyle.None;
  }

  return options.value[OptionsKey.EnhancedMsg].bellStyle;
});

const showBell = computed(() => {
  return bellStyle.value !== BellStyle.None;
});

const hideBadge = computed(() => {
  return !showBell.value || bellStyle.value === BellStyle.Normal || unreadMessageNumber.value === 0;
});

const isBadgeDot = computed(() => {
  return bellStyle.value === BellStyle.BadgeDot;
});

const getMsgListCallback = async (page: number, signal: AbortSignal): Promise<UserMessage[]> => {
  const list = await getUserMsgList(page, signal);
  return list;
};

const {
  dataList: userMessageList,
  scrollbar,
  isFirstPage,
  isFirstPageLoading,
  isFirstPageEmpty,
  isNextPageLoading,
  disableInfiniteScroll,
  errorOccurred,
  getFirstPageData,
  getNextPageData,
  reloadPageData,
  resetScrollLoadState,
} = useScrollLoad<UserMessage>(PAGE_SIZE, getMsgListCallback);

const handlePopoverShow = () => {
  disableTooltip.value = true;
  getFirstPageData();
};

const handlePopoverHide = () => {
  disableTooltip.value = false;
  disableBadge.value = true;
  resetScrollLoadState();

  setTimeout(() => {
    unreadMessageNumber.value = 0;
    disableBadge.value = false;
  }, 500);
};

const handleTopicClick = (e: Event) => {
  emitter.emit('clickTopic', e);
};

const handleTitleClick = (event: Event) => {
  if (event.target instanceof HTMLAnchorElement && event.target.matches(SELECTOR_TOPIC_LINK)) {
    handleTopicClick(event);
  }
};

const handleMessageScrollEnd = (direction: ScrollbarDirection) => {
  if (direction !== 'bottom' || disableInfiniteScroll.value) {
    return;
  }

  getNextPageData();
};

const isMsgUnread = (index: number): boolean => {
  const messageIndex = index + 1;
  return messageIndex <= unreadMessageNumber.value;
};
</script>

<template>
  <ElPopover
    :width="350"
    popper-class="gzkp-dark-popper"
    :popper-style="{ padding: 0, zIndex: 2000 }"
    trigger="click"
    @show="handlePopoverShow"
    @hide="handlePopoverHide"
  >
    <template #reference>
      <div v-show="showBell">
        <ElTooltip
          v-if="showBell"
          :content="bellTip"
          :enterable="false"
          :hide-after="0"
          :show-arrow="false"
          :disabled="disableTooltip"
          popper-class="gzkp-tooltip-popper"
        >
          <ElBadge
            class="message-badge"
            :value="unreadMessageNumber"
            :max="99"
            :hidden="disableBadge || hideBadge"
            :is-dot="isBadgeDot"
          >
            <un-i-mdi-bell-outline class="gzkp-header-icon" />
          </ElBadge>
        </ElTooltip>
      </div>
    </template>
    <template #default>
      <div class="message-list-header">
        <span>{{ $t('gzkHeader.message') }}</span>
        <ElLink class="message-all" type="info" underline="never" :href="API_MSG" target="_blank">
          {{ $t('enhancedMsg.viewAll') }}
          <div class="i-mdi-arrow-top-right-thick"></div>
        </ElLink>
      </div>
      <ElScrollbar ref="scrollbar" :distance="INFINITE_SCROLL_LOAD_DISTANCE" @end-reached="handleMessageScrollEnd">
        <div v-loading="isFirstPageLoading" class="message-list-content">
          <div
            v-for="(item, index) in userMessageList"
            :key="index"
            :class="{
              'message-item': true,
              'message-unread': isMsgUnread(index),
            }"
          >
            <a v-if="item.avatarUrl" :href="item.userLink" target="_blank">
              <img class="message-avatar" :src="item.avatarUrl" alt="" />
            </a>
            <div class="message-main">
              <div class="message-title">
                <a v-if="item.replyType" class="message-link" :href="item.userLink" target="_blank">
                  {{ item.displayName || item.uid }}
                </a>
                <template v-if="item.replyType === ReplyType.Topic">
                  <span class="message-action">{{ $t('enhancedMsg.replyYou') }}</span>
                  <a class="message-link" :href="item.topicLink" target="_blank" @click="handleTopicClick">
                    {{ item.topicTitle }}
                  </a>
                </template>
                <template v-else-if="item.replyType === ReplyType.Mention">
                  <span class="message-action">{{ $t('enhancedMsg.inTopic') }}</span>
                  <a class="message-link" :href="item.topicLink" target="_blank" @click="handleTopicClick">
                    {{ item.topicTitle }}
                  </a>
                  <span class="message-action">{{ $t('enhancedMsg.mentionYou') }}</span>
                </template>
                <span v-else @click="handleTitleClick">
                  <template v-for="(part, partIndex) in item.titleParts" :key="partIndex">
                    <a v-if="part.href" class="message-link" :href="part.href" target="_blank">{{ part.text }}</a>
                    <span v-else-if="part.text" class="message-action">{{ part.text }}</span>
                  </template>
                </span>
              </div>
              <div
                v-if="item.replyContent"
                v-msg-replace:[SELECTOR_NOT_EMOJI_IMG]="$t('enhancedMsg.image')"
                class="message-content"
                v-html="convertEmojiToNative(item.replyContent)"
              ></div>
              <time v-if="item.createdTime" class="message-bell-time">{{ item.createdTime }}</time>
            </div>
          </div>
          <ElSkeleton
            v-if="isNextPageLoading"
            class="message-item message-item-skeleton message-list-loading"
            aria-hidden="true"
            animated
          >
            <template #template>
              <ElSkeletonItem class="message-avatar" variant="rect" />
              <div class="message-main message-list-loading-main">
                <ElSkeletonItem class="message-list-loading-line" variant="text" />
                <ElSkeletonItem class="message-list-loading-line" variant="text" />
                <ElSkeletonItem class="message-list-loading-line message-list-loading-line-short" variant="text" />
              </div>
            </template>
          </ElSkeleton>
          <ElEmpty v-show="isFirstPageEmpty" />
          <LoadError
            v-show="errorOccurred"
            :show-icon="isFirstPage"
            :error-text="$t('common.loadFailedAndRetry')"
            @retry="reloadPageData"
          />
        </div>
      </ElScrollbar>
    </template>
  </ElPopover>
</template>

<style lang="scss">
.gzkp-dark-popper.el-popover:has(> .message-list-header) {
  max-width: calc(100vw - 24px);
}

a.notification-indicator {
  &.contextually-unread {
    padding-left: 0;
    margin: 0 -15px;
    background-color: transparent;
    background-image: none;
    border-width: 0;
  }

  .mail-status {
    &,
    &.unread {
      background-color: var(--el-color-info-light-7);
      background-image: none;
      box-shadow: none;
    }
  }
}
</style>

<style lang="scss" scoped>
$msg-padding: 15px;

.message-badge {
  :deep(.el-badge__content) {
    text-shadow: none;
  }
}

.message-list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $msg-padding;
  font-size: 14px;
  font-weight: bold;
  color: var(--el-text-color-primary);
  border-bottom: 1px solid var(--el-border-color);

  .message-all {
    text-decoration: none;

    &:focus {
      color: var(--el-link-hover-text-color);
    }
  }
}

.message-list-content {
  height: 400px;

  .message-item {
    position: relative;
    display: flex;
    align-items: flex-start;
    padding: $msg-padding;

    &:not(:first-child)::before {
      position: absolute;
      top: -1px;
      right: $msg-padding;
      left: $msg-padding;
      height: 1px;
      content: '';
      background-color: var(--el-border-color);
    }
  }
}

.message-unread {
  background-color: var(--el-color-primary-light-9);
}

.message-avatar {
  width: 40px;
  height: 40px;
  margin-top: 5px;
  margin-right: 10px;
  border-radius: var(--gzkp-avatar-border-radius);
}

.message-main {
  flex: 1;
}

.message-bell-time {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.message-title {
  margin-bottom: 5px;
  font-size: 14px;
  font-weight: bold;
  line-height: 18px;
  color: var(--el-text-color-primary);
}

.message-action {
  margin: 0 5px;
}

.message-link {
  color: var(--el-color-primary);
  cursor: pointer;
  transition: color 0.1s ease-in;

  &:hover {
    color: var(--el-color-primary-light-3);
  }
}

.message-content {
  font-size: 13px;
  color: var(--el-text-color-regular);

  :deep(p) {
    margin-bottom: 0;

    & + p {
      margin-top: 10px;
    }
  }

  :deep(a) {
    color: var(--el-text-color-regular);
  }
}

.message-item-skeleton {
  .message-avatar {
    margin-top: 0;
  }
}

.message-list-loading {
  box-sizing: border-box;
  padding-top: 0;
  margin-top: -15px;
  overflow: hidden;
  overflow-anchor: none;
}

.message-list-loading-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: center;
}

.message-list-loading-line {
  height: 12px;
}

.message-list-loading-line-short {
  width: 50%;
}

@media (prefers-reduced-motion: reduce) {
  .message-list-loading :deep(.el-skeleton__item) {
    animation: none;
  }
}
</style>
