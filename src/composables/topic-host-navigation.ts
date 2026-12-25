import { onBeforeMount, onMounted, onUnmounted } from 'vue';
import { ElMessage } from 'element-plus';

import { request, waitTime } from '@/utils';
import { emitter } from '@/utils/event-bus';
import { TOPIC_CREATE_PATH, topicLinkRegExp } from '@/constants';
import {
  SELECTOR_HIGHLIGHTED_POST_NODE,
  SELECTOR_POST_NODE_FILTER,
  SELECTOR_TOPIC_LINK,
  SELECTOR_TOPIC_NODE_LINK,
} from '@/constants/selector';

import topicLoadingIcon from '@/assets/icons/topic-loading.svg?raw';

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

// @unocss-include
const CREATE_TOPIC_LINK_REGEXP = /\/t\/create\/([^/?#]+)/;
const NODE_PATH_REGEXP = /^\/node\/([^/]+)\/?$/;
const DEFAULT_CREATE_TOPIC_NODE = 'qna';
const CREATE_BUTTON_CLASS = 'gzkp-create-btn';
const CREATE_BUTTON_LOADING_CLASS = `${CREATE_BUTTON_CLASS}-loading`;
const CREATE_BUTTON_SPINNER_CLASS = `${CREATE_BUTTON_CLASS}-spinner`;

const createButtonSpinner = () => {
  const { documentElement: spinner } = new DOMParser().parseFromString(topicLoadingIcon, 'image/svg+xml');
  spinner.classList.add(CREATE_BUTTON_SPINNER_CLASS);
  return spinner;
};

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
  let topicLinkElements: NodeListOf<HTMLAnchorElement>;
  let nodeFilter: HTMLInputElement | null;
  let insertedTopicButton: HTMLAnchorElement | undefined;
  let nodePublishButton: HTMLAnchorElement | null;
  let nodePublishButtonOriginalHtml: string | undefined;
  let nodePublishButtonHadCreateClass = false;
  let isOpeningCreateTopic = false;

  const handleTopicClick = (event: Event) => {
    let link: HTMLAnchorElement | null = null;

    if (event.currentTarget instanceof HTMLAnchorElement) {
      link = event.currentTarget;
    } else if (event.target instanceof Element) {
      link = event.target.closest<HTMLAnchorElement>(SELECTOR_TOPIC_LINK);
    }

    const href = link?.href;
    const topicId = href?.match(topicLinkRegExp)?.[1];

    if (!href || !topicId) {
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
    const createButton = document.querySelector<HTMLAnchorElement>(`.${CREATE_BUTTON_CLASS}`);
    createButton?.classList.add(CREATE_BUTTON_LOADING_CLASS);

    try {
      await waitTime(300);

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
      createButton?.classList.remove(CREATE_BUTTON_LOADING_CLASS);
      (document.activeElement as HTMLElement)?.blur();
    }
  };

  const handleCreateTopicClick = (event: Event) => {
    event.preventDefault();

    const link = event.currentTarget as HTMLAnchorElement;
    const href = link.getAttribute('href');

    if (href) {
      openCreateTopic(href);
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

  const insertTopicButton = () => {
    const publishButton = document.querySelector<HTMLButtonElement>('button.dropdown-toggle');
    const parentElement = publishButton?.parentElement;

    if (publishButton?.innerText.includes('发布新主题') && parentElement) {
      const button = document.createElement('a');
      const editIcon = document.createElement('div');

      button.href = `${TOPIC_CREATE_PATH}${DEFAULT_CREATE_TOPIC_NODE}`;
      button.className = `btn btn-primary ${CREATE_BUTTON_CLASS}`;
      editIcon.className = 'i-mdi-lead-pencil';

      parentElement.prepend(button);
      button.prepend(createButtonSpinner(), editIcon);
      button.addEventListener('click', handleCreateTopicClick);
      insertedTopicButton = button;
    }

    const nodePublishButtonElement = document.querySelector<HTMLAnchorElement>(
      '.node-topics > .ui-header a[href^="/t/create"]',
    );

    if (nodePublishButtonElement?.innerText.includes('创建新主题')) {
      nodePublishButton = nodePublishButtonElement;
      nodePublishButtonOriginalHtml = nodePublishButtonElement.innerHTML;
      nodePublishButtonHadCreateClass = nodePublishButtonElement.classList.contains(CREATE_BUTTON_CLASS);

      nodePublishButtonElement.classList.add(CREATE_BUTTON_CLASS);
      nodePublishButtonElement.innerHTML = '<span>创建新主题</span>';
      nodePublishButtonElement.prepend(createButtonSpinner());
    }
  };

  onBeforeMount(() => {
    insertTopicButton();
  });

  onMounted(() => {
    topicLinkElements = document.querySelectorAll<HTMLAnchorElement>(SELECTOR_TOPIC_LINK);

    topicLinkElements.forEach((element) => {
      const { href } = element;

      if (topicLinkRegExp.test(href)) {
        element.addEventListener('click', handleTopicClick);
      } else if (CREATE_TOPIC_LINK_REGEXP.test(href)) {
        element.addEventListener('click', handleCreateTopicClick);
      }
    });

    nodeFilter = document.querySelector<HTMLInputElement>(SELECTOR_POST_NODE_FILTER);
    nodeFilter?.addEventListener('keydown', handleNodeFilterKeydown, true);

    emitter.on('clickTopic', handleTopicClick);
  });

  onUnmounted(() => {
    topicLinkElements?.forEach((element) => {
      element.removeEventListener('click', handleTopicClick);
      element.removeEventListener('click', handleCreateTopicClick);
    });

    nodeFilter?.removeEventListener('keydown', handleNodeFilterKeydown, true);

    emitter.off('clickTopic', handleTopicClick);
    insertedTopicButton?.removeEventListener('click', handleCreateTopicClick);
    insertedTopicButton?.remove();

    if (nodePublishButton && nodePublishButtonOriginalHtml !== undefined) {
      nodePublishButton.innerHTML = nodePublishButtonOriginalHtml;
      nodePublishButton.classList.toggle(CREATE_BUTTON_CLASS, nodePublishButtonHadCreateClass);
    }
  });

  return {
    openCreateTopicForCurrentNode,
  };
};
