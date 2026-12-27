import { onMounted, onUnmounted } from 'vue';
import { ElMessage } from 'element-plus';

import { request } from '@/utils';
import { emitter } from '@/utils/event-bus';
import { TOPIC_CREATE_PATH, topicLinkRegExp } from '@/constants';
import {
  SELECTOR_HIGHLIGHTED_POST_NODE,
  SELECTOR_POST_BUTTONS,
  SELECTOR_POST_NODE_FILTER,
  SELECTOR_TOPIC_LINK,
  SELECTOR_TOPIC_NODE_LINK,
} from '@/constants/selector';

import type { Ref } from 'vue';
import type { TopicAddonMode } from '@/types';

interface UseTopicHostNavigationOptions {
  isTopicPage: Readonly<Ref<boolean>>;
  openTopicInBlank: Readonly<Ref<boolean>>;
  onTopicSelected: (topicId: string | undefined) => void;
  onCreateTopic: (node: string, mode: TopicAddonMode) => void;
}

interface UseTopicHostNavigationResult {
  openCreateTopicForCurrentNode: () => Promise<void>;
}

const CREATE_TOPIC_LINK_REGEXP = /\/t\/create\/([^/?#]+)/;
const NODE_PATH_REGEXP = /^\/node\/([^/]+)\/?$/;
const DEFAULT_CREATE_TOPIC_NODE = 'qna';
const CREATE_BUTTON_CLASS = 'gzkp-create-btn';
const CREATE_BUTTON_LOADING_CLASS = `${CREATE_BUTTON_CLASS}-loading`;

const getCurrentNode = () => {
  const nodeFromPath = location.pathname.match(NODE_PATH_REGEXP)?.[1];

  if (nodeFromPath) {
    return nodeFromPath;
  }

  const nodeLink = document.querySelector<HTMLAnchorElement>(SELECTOR_TOPIC_NODE_LINK);
  const nodeFromTopic = nodeLink && new URL(nodeLink.href).pathname.match(NODE_PATH_REGEXP)?.[1];

  return nodeFromTopic || DEFAULT_CREATE_TOPIC_NODE;
};

export const useTopicHostNavigation = ({
  isTopicPage,
  openTopicInBlank,
  onTopicSelected,
  onCreateTopic,
}: UseTopicHostNavigationOptions): UseTopicHostNavigationResult => {
  let nodeFilter: HTMLInputElement | null;
  let isOpeningCreateTopic = false;

  const handleTopicClick = (event: Event) => {
    if (event.defaultPrevented) {
      return;
    }

    let link: HTMLAnchorElement | null = null;

    if (event.currentTarget instanceof HTMLAnchorElement) {
      link = event.currentTarget;
    } else if (event.target instanceof Element) {
      link = event.target.closest<HTMLAnchorElement>(SELECTOR_TOPIC_LINK);
    }

    if (!link || link.origin !== location.origin) {
      return;
    }

    const { href, pathname, search } = link;

    if (CREATE_TOPIC_LINK_REGEXP.test(pathname)) {
      event.preventDefault();
      openCreateTopic(pathname + search);
      return;
    }

    const topicId = pathname.match(topicLinkRegExp)?.[1];

    if (!topicId) {
      return;
    }

    event.preventDefault();

    if (isTopicPage.value || openTopicInBlank.value) {
      window.open(href);
      return;
    }

    onTopicSelected(topicId);
  };

  const openCreateTopic = async (href: string) => {
    const node = href.match(CREATE_TOPIC_LINK_REGEXP)?.[1];

    if (!node || isOpeningCreateTopic) {
      return;
    }

    isOpeningCreateTopic = true;

    const createButtons = document.querySelectorAll(SELECTOR_POST_BUTTONS);

    for (const button of createButtons) {
      button.classList.add(CREATE_BUTTON_CLASS, CREATE_BUTTON_LOADING_CLASS);
    }

    try {
      if (import.meta.env.PROD) {
        await request(href, { credentials: 'include' });
      }

      const { searchParams } = new URL(href, location.href);
      const modes = ['poll', 'bounty', 'guess'] as const;
      const mode = modes.find((name) => {
        return searchParams.get(name) === '1';
      });

      onCreateTopic(node, mode ?? 'none');
    } catch (err) {
      ElMessage.error((err as Error).message);
      console.error(err);
    } finally {
      isOpeningCreateTopic = false;

      for (const button of createButtons) {
        button.classList.remove(CREATE_BUTTON_CLASS, CREATE_BUTTON_LOADING_CLASS);
      }

      (document.activeElement as HTMLElement)?.blur();
    }
  };

  const handleNodeFilterKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented) {
      return;
    }

    const link = document.querySelector<HTMLAnchorElement>(SELECTOR_HIGHLIGHTED_POST_NODE);

    if (!link) {
      return;
    }

    // 在论坛直接跳转前，沿用点击节点时的弹窗和选择器关闭逻辑。
    event.preventDefault();
    event.stopImmediatePropagation();
    link.click();
  };

  const openCreateTopicForCurrentNode = () => {
    return openCreateTopic(`${TOPIC_CREATE_PATH}${getCurrentNode()}`);
  };

  onMounted(() => {
    // 首页切换标签时论坛会替换列表，委托点击以覆盖新插入的链接。
    document.body.addEventListener('click', handleTopicClick);

    nodeFilter = document.querySelector<HTMLInputElement>(SELECTOR_POST_NODE_FILTER);
    nodeFilter?.addEventListener('keydown', handleNodeFilterKeydown, true);

    emitter.on('clickTopic', handleTopicClick);
  });

  onUnmounted(() => {
    document.body.removeEventListener('click', handleTopicClick);

    nodeFilter?.removeEventListener('keydown', handleNodeFilterKeydown, true);

    emitter.off('clickTopic', handleTopicClick);
  });

  return {
    openCreateTopicForCurrentNode,
  };
};
