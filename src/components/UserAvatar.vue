<script setup lang="ts">
import { computed } from 'vue';

import { addUnit } from '@/utils';

import adminIcon from '@/assets/icons/admin.svg?raw';
import builderIcon from '@/assets/icons/builder.svg?raw';
import proIcon from '@/assets/icons/pro.svg?raw';

import type { CSSProperties } from 'vue';
import type { UserBadges } from '@/types';

interface Props extends UserBadges {
  uid?: string;
  userLink?: string;
  avatarUrl?: string;
  avatarSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  uid: '',
  userLink: '',
  avatarUrl: '',
  avatarSize: 40,
});

const badge = computed(() => {
  if (props.adminTitle) {
    return {
      title: props.adminTitle,
      icon: adminIcon,
      className: 'user-avatar-admin',
    };
  }

  if (props.proBadge) {
    return {
      title: props.proBadge.title || props.proBadge.text,
      icon: proIcon,
      className: 'user-avatar-pro',
    };
  }

  if (props.builderTitle) {
    return {
      title: props.builderTitle,
      icon: builderIcon,
      className: 'user-avatar-builder',
    };
  }

  return undefined;
});

const imgStyle = computed<CSSProperties>(() => {
  const size = addUnit(props.avatarSize);

  return {
    width: size,
    height: size,
  };
});
</script>

<template>
  <component
    :is="userLink ? 'a' : 'span'"
    class="user-avatar"
    :data-gzkp-user-info-trigger="userLink ? '' : undefined"
    :data-gzkp-user-uid="uid || undefined"
    :href="userLink || undefined"
    :target="userLink ? '_blank' : undefined"
  >
    <img class="user-avatar-img" :style="imgStyle" :src="avatarUrl" alt="" />
    <span
      v-if="badge"
      :class="['user-avatar-badge', badge.className]"
      role="img"
      :title="badge.title"
      :aria-label="badge.title"
      v-html="badge.icon"
    ></span>
  </component>
</template>

<style lang="scss" scoped>
.user-avatar {
  position: relative;
  display: inline-flex;
  flex: none;
  height: fit-content;
}

.user-avatar-img {
  border-radius: var(--gzkp-avatar-border-radius);
}

.user-avatar-badge {
  position: absolute;
  right: -4px;
  bottom: -4px;
  display: flex;
  width: clamp(14px, 40%, 20px);
  aspect-ratio: 1;
}

.user-avatar-pro {
  color: var(--gzkp-badge-pro-color);
}

.user-avatar-admin {
  color: var(--gzkp-badge-admin-color);
}

.user-avatar-builder {
  color: var(--gzkp-badge-builder-color);
}
</style>
