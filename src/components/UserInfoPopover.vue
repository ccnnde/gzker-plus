<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';

import { useStorageStore } from '@/stores/storage';
import { API_USER, blockUser, followUser, getUserInfo, unblockUser } from '@/api';

import LoadError from './LoadError.vue';
import UserAvatar from './UserAvatar.vue';

import type { PopoverProps } from 'element-plus';
import type { UserInfo } from '@/types';

interface Props extends Partial<PopoverProps> {
  uid: string;
  zIndex?: number;
  virtualRef?: HTMLElement;
  virtualTriggering?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  persistent: true,
  teleported: true,
  visible: null,
  virtualTriggering: false,
});

const emit = defineEmits<{
  contentFocusin: [event: FocusEvent];
  contentFocusout: [event: FocusEvent];
  contentMouseenter: [event: MouseEvent];
  contentMouseleave: [event: MouseEvent];
  hide: [];
}>();

const storage = useStorageStore();
const { settings } = storeToRefs(storage);

const isLoading = ref(false);
const errorOccurred = ref(false);
const userInfo = ref<UserInfo>();

const STATISTIC_PLACEHOLDER = '—';

const isEmptyStatistic = (value: string | undefined): boolean => {
  return !value || value.trim() === STATISTIC_PLACEHOLDER;
};

let requestVersion = 0;

const isUserMySelf = computed(() => {
  return userInfo.value?.uid === settings.value?.loginUserId;
});

const isCurrentRequest = (version: number, uid: string): boolean => {
  return version === requestVersion && uid === props.uid;
};

const resetRequestState = () => {
  requestVersion += 1;
  isLoading.value = false;
  errorOccurred.value = false;
};

const handleRequestError = (error: unknown) => {
  errorOccurred.value = true;

  const requestError = error as Error;
  ElMessage.error(requestError.message);
  console.error(error);
};

const handleUserInfoRequest = async (uid: string, callback: () => Promise<UserInfo>) => {
  const version = ++requestVersion;
  isLoading.value = true;
  errorOccurred.value = false;

  try {
    const nextUserInfo = await callback();

    if (!isCurrentRequest(version, uid)) {
      return;
    }

    userInfo.value = nextUserInfo;
  } catch (error) {
    if (!isCurrentRequest(version, uid)) {
      return;
    }

    handleRequestError(error);
  } finally {
    if (isCurrentRequest(version, uid)) {
      isLoading.value = false;
    }
  }
};

const handlePopoverShow = () => {
  const uid = props.uid;

  if (!uid) {
    return;
  }

  userInfo.value = undefined;
  handleUserInfoRequest(uid, () => {
    return getUserInfo(uid);
  });
};

const handlePopoverHide = () => {
  if (props.visible) {
    return;
  }

  userInfo.value = undefined;
  resetRequestState();
  emit('hide');
};

const openUserPage = (path: string = '') => {
  window.open(`${API_USER}${userInfo.value?.uid}${path}`);
};

const blurPointerTarget = (event: MouseEvent) => {
  if (event.detail > 0 && event.currentTarget instanceof HTMLElement) {
    event.currentTarget.blur();
  }
};

const handleUserFollow = (event: MouseEvent) => {
  blurPointerTarget(event);

  const currentUserInfo = userInfo.value;

  if (!currentUserInfo?.uid || currentUserInfo.blocked) {
    return;
  }

  const { uid } = currentUserInfo;

  handleUserInfoRequest(props.uid, () => {
    return followUser(uid);
  });
};

const handleUserBlock = (event: MouseEvent) => {
  blurPointerTarget(event);

  const currentUserInfo = userInfo.value;

  if (!currentUserInfo?.memberNo) {
    return;
  }

  const { memberNo, blocked } = currentUserInfo;

  handleUserInfoRequest(props.uid, () => {
    if (blocked) {
      return unblockUser(memberNo);
    }

    return blockUser(memberNo);
  });
};
</script>

<template>
  <ElPopover
    :width="300"
    popper-class="gzkp-dark-popper"
    :popper-style="{ padding: 0 }"
    :show-after="showAfter"
    :hide-after="hideAfter"
    :visible="visible"
    :z-index="zIndex"
    :disabled="!uid"
    :virtual-ref="virtualRef"
    :virtual-triggering="virtualTriggering"
    :persistent="persistent"
    :teleported="teleported"
    placement="top"
    @show="handlePopoverShow"
    @hide="handlePopoverHide"
  >
    <template v-if="!virtualTriggering" #reference>
      <slot></slot>
    </template>
    <template #default>
      <div
        v-loading="isLoading"
        class="user-info-container"
        @mouseenter="emit('contentMouseenter', $event)"
        @mouseleave="emit('contentMouseleave', $event)"
        @focusin="emit('contentFocusin', $event)"
        @focusout="emit('contentFocusout', $event)"
      >
        <template v-if="userInfo">
          <div class="user-basic-info">
            <UserAvatar
              class="user-info-popover-avatar"
              :avatar-url="userInfo.avatarUrl"
              :avatar-size="65"
              :admin-title="userInfo.adminTitle"
              :pro-badge="userInfo.proBadge"
              :builder-title="userInfo.builderTitle"
            />
            <div class="user-basic-info-detail">
              <div class="user-basic-info-item">
                <un-i-mdi-account class="user-basic-info-icon" />
                <span class="user-basic-info-text uno-cursor-pointer" @click="openUserPage()">
                  {{ userInfo.nickname || userInfo.uid }}
                </span>
              </div>
              <div class="user-basic-info-item">
                <un-i-mdi-alpha-n-circle-outline class="user-basic-info-icon" />
                <span class="user-basic-info-text">
                  {{ $t('floatUserInfo.memberNo', { no: userInfo.memberNo }) }}
                </span>
              </div>
              <div class="user-basic-info-item">
                <un-i-mdi-office-building-marker class="user-basic-info-icon" />
                <span class="user-basic-info-text">
                  {{ $t('floatUserInfo.checkInTime', { time: userInfo.checkInTime }) }}
                </span>
              </div>
            </div>
          </div>
          <ElRow>
            <ElCol
              :class="['user-statistic-info', { 'user-info-popover-statistic-link': userInfo.topicListPublic }]"
              :span="6"
              :title="userInfo.topicListTitle"
              @click="userInfo.topicListPublic && openUserPage('/topics')"
            >
              <span class="user-statistic-type">{{ $t('floatUserInfo.topic') }}</span>
              <span class="user-statistic-value" :data-empty="isEmptyStatistic(userInfo.topicNumber)">
                {{ userInfo.topicNumber || STATISTIC_PLACEHOLDER }}
              </span>
            </ElCol>
            <ElCol
              :class="['user-statistic-info', { 'user-info-popover-statistic-link': userInfo.replyListPublic }]"
              :span="6"
              :title="userInfo.replyListTitle"
              @click="userInfo.replyListPublic && openUserPage('/replies')"
            >
              <span class="user-statistic-type">{{ $t('common.reply') }}</span>
              <span class="user-statistic-value" :data-empty="isEmptyStatistic(userInfo.replyNumber)">
                {{ userInfo.replyNumber || STATISTIC_PLACEHOLDER }}
              </span>
            </ElCol>
            <ElCol
              :class="['user-statistic-info', { 'user-info-popover-statistic-link': userInfo.favoriteListPublic }]"
              :span="6"
              :title="userInfo.favoriteListTitle"
              @click="userInfo.favoriteListPublic && openUserPage('/favorites')"
            >
              <span class="user-statistic-type">{{ $t('common.favorite') }}</span>
              <span class="user-statistic-value" :data-empty="isEmptyStatistic(userInfo.favoriteNumber)">
                {{ userInfo.favoriteNumber || STATISTIC_PLACEHOLDER }}
              </span>
            </ElCol>
            <ElCol class="user-statistic-info" :span="6">
              <span class="user-statistic-type">{{ $t('floatUserInfo.credit') }}</span>
              <span class="user-statistic-value" :data-empty="isEmptyStatistic(userInfo.creditValue)">
                {{ userInfo.creditValue || STATISTIC_PLACEHOLDER }}
              </span>
            </ElCol>
          </ElRow>
          <ElRow :gutter="10">
            <ElCol :span="12">
              <ElButton
                class="user-operate-btn"
                type="primary"
                :disabled="isUserMySelf || !userInfo.uid || userInfo.blocked"
                @click="handleUserFollow"
              >
                {{ userInfo.followed ? $t('floatUserInfo.followed') : $t('floatUserInfo.follow') }}
              </ElButton>
            </ElCol>
            <ElCol :span="12">
              <ElButton
                class="user-operate-btn"
                type="primary"
                plain
                :disabled="isUserMySelf || !userInfo.memberNo"
                @click="handleUserBlock"
              >
                {{ userInfo.blocked ? $t('floatUserInfo.blocked') : $t('floatUserInfo.block') }}
              </ElButton>
            </ElCol>
          </ElRow>
        </template>
        <LoadError v-else-if="errorOccurred" />
      </div>
    </template>
  </ElPopover>
</template>

<style lang="scss" scoped>
.user-info-container {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 189px;
  padding: 12px;
}

.user-basic-info {
  display: flex;
  align-items: stretch;
  height: 65px;
}

.user-info-popover-avatar {
  margin-right: 10px;

  :deep(img) {
    object-fit: cover;
  }
}

.user-basic-info-detail {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.user-basic-info-item {
  display: flex;
  align-items: center;
}

.user-basic-info-icon {
  margin-right: 3px;
  font-size: 15px;
  color: var(--el-text-color-secondary);
}

.user-basic-info-text {
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.user-statistic-type {
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.user-statistic-value {
  font-size: 15px;
  line-height: 22px;
  color: var(--el-text-color-primary);

  &[data-empty='true'] {
    font-size: 12px;
    color: var(--el-text-color-regular);
    transform: scaleX(0.5);
  }
}

.user-statistic-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: default;
}

.user-info-popover-statistic-link {
  cursor: pointer;

  &:hover {
    .user-statistic-type,
    .user-statistic-value:not([data-empty='true']) {
      color: var(--el-color-primary);
    }
  }
}

.user-operate-btn {
  width: 100%;
}
</style>
