<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

import { API_USER } from '@/api';
import { addUnit } from '@/utils';
import { initialElementPositionAndSize } from '@/constants';
import { SELECTOR_USER_AVATAR } from '@/constants/selector';

import ElementConfig from './ElementConfig.vue';
import UserInfoPopover from './UserInfoPopover.vue';

let avatarHoverTimer: number | undefined;

const avatarWrapperStyle = ref(initialElementPositionAndSize);
const uid = ref('');

const userLink = computed(() => {
  return `${API_USER}${uid.value}`;
});

onMounted(() => {
  // 首页切换标签会替换头像，在捕获阶段监听不冒泡的进入和离开事件。
  document.body.addEventListener('mouseenter', handleAvatarMouseEnter, true);
  document.body.addEventListener('mouseleave', handleAvatarMouseLeave, true);
});

onUnmounted(() => {
  window.clearTimeout(avatarHoverTimer);

  document.body.removeEventListener('mouseenter', handleAvatarMouseEnter, true);
  document.body.removeEventListener('mouseleave', handleAvatarMouseLeave, true);
});

const isUserAvatar = (target: EventTarget | null): target is HTMLImageElement => {
  return target instanceof HTMLImageElement && target.matches(SELECTOR_USER_AVATAR);
};

const handleAvatarMouseEnter = (event: MouseEvent) => {
  const avatar = event.target;

  if (!isUserAvatar(avatar)) {
    return;
  }

  window.clearTimeout(avatarHoverTimer);
  avatarHoverTimer = window.setTimeout(() => {
    const link = avatar.parentElement;

    if (!avatar.isConnected || !(link instanceof HTMLAnchorElement)) {
      return;
    }

    const { left, top, width, height } = avatar.getBoundingClientRect();
    uid.value = link.href.split(API_USER)[1] || '';
    avatarWrapperStyle.value = {
      left: addUnit(left),
      top: addUnit(top + document.documentElement.scrollTop),
      width: addUnit(width),
      height: addUnit(height),
    };
  }, 100);
};

const handleAvatarMouseLeave = (event: MouseEvent) => {
  if (isUserAvatar(event.target)) {
    window.clearTimeout(avatarHoverTimer);
  }
};

const handlePopoverHide = () => {
  uid.value = '';
  avatarWrapperStyle.value = initialElementPositionAndSize;
};
</script>

<template>
  <ElementConfig>
    <UserInfoPopover :uid="uid" :show-after="200" :hide-after="100" @hide="handlePopoverHide">
      <a class="avatar-wrapper" :style="avatarWrapperStyle" :href="userLink" target="_blank"></a>
    </UserInfoPopover>
  </ElementConfig>
</template>

<style lang="scss" scoped>
.avatar-wrapper {
  position: absolute;
  cursor: pointer;
  border-radius: var(--gzkp-avatar-border-radius);

  &::before,
  &::after {
    position: absolute;
    right: 0;
    left: 0;
    height: 20px;
    content: '';
    background-color: transparent;
  }

  &::before {
    top: -20px;
  }

  &::after {
    bottom: -20px;
  }
}
</style>
