import { createApp } from 'vue';
import { ElLoading } from 'element-plus/es/components/loading/index.mjs';
import Cookies from 'js-cookie';
import { cloneDeep, debounce, merge } from 'lodash-es';
import { browser } from 'wxt/browser';
import { createIntegratedUi } from 'wxt/utils/content-script-ui/integrated';

import { useStorageStore } from '@/stores/storage';
import i18n, { t } from '@/i18n';
import { API_TOPIC, API_USER } from '@/api';
import { DARK_MODE_CLASS, DarkMode, defaultExtensionStorage, GZK_URL, THEME_ATTR, topicLinkRegExp } from '@/constants';
import {
  ALREADY_LIKE,
  CAN_NOT_FAVORITE_YOUR_TOPIC,
  CAN_NOT_LIKE_YOUR_REPLY,
  CAN_NOT_LIKE_YOUR_TOPIC,
  USER_NOT_LOGIN,
} from '@/constants/res-msg';
import {
  SELECTOR_LOGIN_USER_LINK,
  SELECTOR_TOP_NAVBAR,
  SELECTOR_TOPIC_LINK,
  SELECTOR_USER_ADMIN_BADGE,
  SELECTOR_USER_BUILDER_BADGE,
} from '@/constants/selector';

import type { App } from 'vue';
import type { LoadingOptions } from 'element-plus';
import type { DarkTheme, LightTheme } from '@/constants';
import type {
  ApiJsonResponse,
  Base64File,
  ExtensionMessage,
  MetadataLink,
  ScriptAppOptions,
  StorageSettings,
  UserReplyItem,
  VoteResponse,
} from '@/types';

const getResMessage = (msg: string): string => {
  switch (msg) {
    case USER_NOT_LOGIN:
      return t('common.plzLogin');
    case ALREADY_LIKE:
      return t('resMessage.alreadyLiked');
    case CAN_NOT_FAVORITE_YOUR_TOPIC:
      return t('resMessage.canNotFavoriteYourTopic');
    case CAN_NOT_LIKE_YOUR_TOPIC:
      return t('resMessage.canNotLikeYourTopic');
    case CAN_NOT_LIKE_YOUR_REPLY:
      return t('resMessage.canNotLikeYourReply');
    default:
      return msg;
  }
};

const requestText = async (url: string, init?: RequestInit): Promise<string> => {
  const res = await fetch(GZK_URL + url, init);

  if (!res.ok || res.status !== 200) {
    throw new HttpError(res.status);
  }

  if (res.redirected && res.url.includes('/login')) {
    throw new Error(t('common.plzLogin'));
  }

  const data = await res.text();

  if (!data) {
    throw new Error(t('common.emptyData'));
  }

  return data;
};

const blockedTopicDisplayValues = new Map<HTMLElement, string>();

export const createScriptApp = (options: ScriptAppOptions) => {
  const { root, pinia, context, containerId, containerParentNode, onRemove } = options;

  if (!containerParentNode) {
    return;
  }

  const ui = createIntegratedUi<App>(context, {
    position: 'inline',
    anchor: containerParentNode,
    onMount(container) {
      const app = createApp(root);

      container.id = containerId;
      app.use(pinia);
      app.use(i18n);
      app.mount(container);

      return app;
    },
    onRemove(app) {
      app?.unmount();
      onRemove?.();
    },
  });

  ui.mount();
};

export const translateNavigation = (title?: string) => {
  return title ? t('navigation.' + title) : '';
};

export const initStorage = async () => {
  const currentSettings = await getStorage();
  const fullSettings = cloneDeep(defaultExtensionStorage);

  merge(fullSettings, currentSettings);
  await setStorage(fullSettings);
};

export const setStorage = async (settings: Partial<StorageSettings>) => {
  try {
    await browser.storage.sync.set(settings);
  } catch (err) {
    console.error(err);
    throw new Error(t('options.storageFailed'));
  }
};

export const getStorage = async (): Promise<StorageSettings> => {
  const settings = await browser.storage.sync.get();
  return settings as unknown as StorageSettings;
};

/**
 * 创建防抖的 storage 同步函数
 * - 从 storage 同步设置到 store
 * - 用于 `storage.sync.onChanged` 监听
 * - 添加防抖，避免频繁修改导致大量 I/O
 */
export const createDebouncedStorageSync = () => {
  return debounce(
    async () => {
      const store = useStorageStore();
      const settings = await getStorage();
      store.updateSettingsFromStorage(settings);
    },
    300,
    { maxWait: 1000 },
  );
};

export class HttpError extends Error {
  public constructor(public readonly status: number) {
    super(`HTTP Error: ${status}`);
  }
}

export const requestJson = async <T extends ApiJsonResponse>(url: string, init?: RequestInit): Promise<T> => {
  const text = await requestText(url, init);
  const data = JSON.parse(text) as T;

  if (!data.success) {
    throw new Error(getResMessage(data.message));
  }

  return data;
};

export const request = async (url: string, init?: RequestInit): Promise<string> => {
  const data = await requestText(url, init);
  let response: ApiJsonResponse;

  try {
    response = JSON.parse(data) as ApiJsonResponse;
  } catch {
    return data;
  }

  if (!response.success) {
    throw new Error(getResMessage(response.message));
  }

  return response.message;
};

export const addUnit = (val: number, unit: string = 'px'): string => {
  return val + unit;
};

export const waitTime = async (time: number = 100) => {
  await new Promise((resolve) => {
    setTimeout(resolve, time);
  });
};

export const getRequiredElement = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`Missing element: ${id}`);
  }

  return element as T;
};

export const getLoginUserId = () => {
  const loginUserLinkEle = document.querySelector(SELECTOR_LOGIN_USER_LINK) as HTMLAnchorElement | null;
  const loginUserId = loginUserLinkEle?.href.split(API_USER)[1];
  return loginUserId;
};

export const getXsrfToken = () => {
  return Cookies.get('_xsrf') || '';
};

export const getTopicUrl = (topicId?: string) => {
  return `${GZK_URL}${API_TOPIC}${topicId}`;
};

export const getReplyKey = (replyItem: UserReplyItem, index: number): string => {
  if (replyItem.replyId) {
    return `reply-id:${replyItem.replyId}`;
  }

  if (replyItem.replyNo) {
    return `reply-no:${replyItem.replyNo}`;
  }

  return `reply-index:${index}`;
};

export const handleReplyLike = (replyItem: UserReplyItem, data: VoteResponse) => {
  replyItem.liked = data.voted;
  replyItem.likeNumber = String(data.count);
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1] || '');
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

export const base64ToFile = (file: Base64File): File => {
  const byteCharacters = atob(file.base64Str);
  const byteNumbers = new Array(byteCharacters.length);

  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }

  const byteArray = new Uint8Array(byteNumbers);
  return new File([byteArray], file.name, { type: file.type });
};

export const checkMacOS = () => {
  return navigator.platform.toUpperCase().indexOf('MAC') >= 0;
};

export const blockTopics = (topicIds: string[], keywords?: string[]) => {
  if (!topicIds.length && !keywords?.length) {
    return;
  }

  const topicElements = [
    ...document.querySelectorAll<HTMLElement>('.topic-item'),
    ...document.querySelectorAll<HTMLElement>('.hot-topics .cell'),
  ];

  topicElements.forEach((element) => {
    const topicLinkElement = element.querySelector<HTMLAnchorElement>(SELECTOR_TOPIC_LINK);

    if (!topicLinkElement) {
      return;
    }

    const topicId = topicLinkElement.pathname.match(topicLinkRegExp)?.[1];
    const topicTitle = topicLinkElement.innerText;
    const isKeywordHit = keywords?.some((k) => {
      if (k.startsWith('/')) {
        const isKeywordReg = k.match(/^\/(.+)\/([gimsuy]*)$/);

        if (isKeywordReg) {
          const [, pattern, flags] = isKeywordReg;

          if (!pattern) {
            return false;
          }

          try {
            const regExp = new RegExp(pattern, flags);
            return regExp.test(topicTitle);
          } catch {
            return false;
          }
        } else {
          return false;
        }
      }

      return topicTitle.includes(k);
    });

    if (isKeywordHit || topicIds.includes(topicId as string)) {
      if (!blockedTopicDisplayValues.has(element)) {
        blockedTopicDisplayValues.set(element, element.style.display);
      }

      element.style.display = 'none';
    }
  });
};

export const restoreBlockedTopics = () => {
  blockedTopicDisplayValues.forEach((display, element) => {
    element.style.display = display;
  });
  blockedTopicDisplayValues.clear();
};

export const showGlobalLoading = (options?: LoadingOptions) => {
  const loading = ElLoading.service(options);
  window.__GZK_ElLoading = loading;
};

export const hideGlobalLoading = () => {
  window.__GZK_ElLoading?.close();
  window.__GZK_ElLoading = undefined;
};

export const isGlobalLoadingVisible = () => {
  const loadingEle = document.querySelector('.el-loading-mask.is-fullscreen');
  return !!loadingEle;
};

/**
 * 计算主题页面中主题浏览框的视口高度比例（以 px 为单位进行计算）
 */
export const calcTopicPageDialogVH = () => {
  const { innerHeight } = window;
  const topNavBar = document.querySelector(SELECTOR_TOP_NAVBAR);
  const topNavBarHeight = topNavBar?.clientHeight || 50;
  const dialogVerticalMargin = 20;
  const dialogVH = Math.floor(((innerHeight - topNavBarHeight - dialogVerticalMargin) * 100) / innerHeight);
  return dialogVH;
};

export const sendMessageToTab = async (tabId: number | undefined, message: ExtensionMessage) => {
  if (tabId === undefined) {
    throw new Error('sendMessageToTab: Tab id is undefined');
  }

  const MAX_RETRY_COUNT = 10;
  let attempts = 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const trySending = async (): Promise<any> => {
    attempts++;

    try {
      const res = await browser.tabs.sendMessage(tabId, message);
      console.log(`sendMessageToTab: Message successfully sent to Tab ${tabId}`);
      return res;
    } catch (err) {
      const { message } = err as Error;
      console.error(`sendMessageToTab: Failed to send message: ${message}`);

      if (!message.includes('Could not establish connection. Receiving end does not exist')) {
        throw err;
      }

      if (attempts < MAX_RETRY_COUNT) {
        console.log(`sendMessageToTab: Retrying to send message... (Attempted ${attempts} times)`);
        await waitTime(50);
        return await trySending();
      } else {
        throw new Error(`sendMessageToTab: Reached maximum retry count ${MAX_RETRY_COUNT}`);
      }
    }
  };

  return await trySending();
};

/**
 * 判断是否应该使用深色模式
 * @param mode 用户设置的深色模式
 * @param isSystemDark 系统是否为深色模式
 */
export const shouldBeDarkMode = (mode: DarkMode, isSystemDark: boolean): boolean => {
  if (mode === DarkMode.On) {
    return true;
  }

  if (mode === DarkMode.Off) {
    return false;
  }

  return isSystemDark;
};

/**
 * 更新 DOM 的 dark class
 * @param isDark 是否为深色模式
 */
export const updateDarkModeClass = (isDark: boolean) => {
  if (isDark) {
    document.documentElement.classList.add(DARK_MODE_CLASS);
  } else {
    document.documentElement.classList.remove(DARK_MODE_CLASS);
  }
};

/**
 * 检查系统是否为深色模式
 */
export const isSystemDarkMode = () => {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

/**
 * 检查当前是否为深色模式（基于 DOM class）
 */
export const isCurrentDarkMode = () => {
  return document.documentElement.classList.contains(DARK_MODE_CLASS);
};

/**
 * 更新主题属性
 * @param theme 主题名称
 * @param mode 'dark' | 'light'
 */
export const updateThemeAttribute = (theme: string, mode: 'dark' | 'light') => {
  if (theme === 'default' && mode === 'light') {
    document.documentElement.removeAttribute(THEME_ATTR);
  } else {
    document.documentElement.setAttribute(THEME_ATTR, `${mode}-${theme}`);
  }
};

/**
 * 更新深色主题
 * @param theme 深色主题
 */
export const updateDarkTheme = (theme: DarkTheme) => {
  updateThemeAttribute(theme, 'dark');
};

/**
 * 更新浅色主题
 * @param theme 浅色主题
 */
export const updateLightTheme = (theme: LightTheme) => {
  updateThemeAttribute(theme, 'light');
};

/**
 * 清除当前活动元素的焦点
 */
export const blurActiveElement = () => {
  (document.activeElement as HTMLElement | null)?.blur();
};

export const parseBuilderTitle = (container: Element | null | undefined): string | undefined => {
  return container?.querySelector(SELECTOR_USER_BUILDER_BADGE)?.getAttribute('title') || undefined;
};

export const parseAdminTitle = (...containers: (Element | null | undefined)[]): string | undefined => {
  for (const container of containers) {
    const badge = container?.querySelector(SELECTOR_USER_ADMIN_BADGE);

    if (badge) {
      return badge.getAttribute('title') || badge.getAttribute('aria-label') || t('enhancedTopic.administrator');
    }
  }

  return undefined;
};

export const parseMetadataLink = (element: Element | null | undefined): MetadataLink | undefined => {
  const text = element?.textContent?.trim();

  if (!text) {
    return undefined;
  }

  return {
    text,
    href: element?.getAttribute('href') || undefined,
    title: element?.getAttribute('title') || undefined,
  };
};
