import { escapeRegExp } from 'lodash-es';

import { t } from '@/i18n';
import { parseAdminTitle, parseBuilderTitle, parseMetadataLink } from '@/utils';
import { createPollDraft, parsePollDraft } from '@/utils/topic-poll-editor';
import { GZK_URL, NoticeKind, ReplyType, SearchResultType } from '@/constants';
import {
  SELECTOR_CREDIT_LEVEL,
  SELECTOR_PROFILE_DIRECT_MESSAGE_LINK,
  SELECTOR_TOPIC_ADDONS,
  SELECTOR_TOPIC_LINK,
  SELECTOR_USER_AVATAR,
  SELECTOR_USER_DISPLAY_NAME,
  SELECTOR_USER_LEGACY_ID,
  SELECTOR_USER_LINK,
  SELECTOR_USER_PRO_BADGE,
} from '@/constants/selector';

import type {
  MetadataLink,
  SearchNodeOption,
  SearchTopicItem,
  SearchTopicResult,
  TopicEditData,
  TreeNode,
  UserInfo,
  UserMessage,
} from '@/types';

const getElementText = (parent: ParentNode | null, selector: string): string | undefined => {
  return parent?.querySelector(selector)?.textContent?.trim() || undefined;
};

const getSearchPageNumber = (link: HTMLAnchorElement | undefined): number | undefined => {
  const href = link?.getAttribute('href');

  if (!href) {
    return undefined;
  }

  const page = Number(new URLSearchParams(href.split('?')[1]).get('p') || 1);
  return Number.isInteger(page) && page > 0 ? page : undefined;
};

const highlightSearchKeywords = (element: HTMLElement | null, query: string): string | undefined => {
  if (!element) {
    return undefined;
  }

  const keywords = Array.from(new Set(query.trim().split(/\s+/).filter(Boolean))).sort(
    (firstKeyword, secondKeyword) => secondKeyword.length - firstKeyword.length,
  );

  if (keywords.length === 0) {
    return element.innerHTML || undefined;
  }

  const pattern = new RegExp(keywords.map(escapeRegExp).join('|'), 'giu');
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];

  while (walker.nextNode()) {
    const textNode = walker.currentNode as Text;

    if (!textNode.parentElement?.closest('mark')) {
      textNodes.push(textNode);
    }
  }

  textNodes.forEach((textNode) => {
    const text = textNode.data;
    const matches = Array.from(text.matchAll(pattern));

    if (matches.length === 0) {
      return;
    }

    const fragment = element.ownerDocument.createDocumentFragment();
    let lastIndex = 0;

    matches.forEach((match) => {
      const matchIndex = match.index;

      if (matchIndex > lastIndex) {
        fragment.append(text.slice(lastIndex, matchIndex));
      }

      const markElement = element.ownerDocument.createElement('mark');
      markElement.textContent = match[0];
      fragment.append(markElement);
      lastIndex = matchIndex + match[0].length;
    });

    if (lastIndex < text.length) {
      fragment.append(text.slice(lastIndex));
    }

    textNode.replaceWith(fragment);
  });

  return element.innerHTML || undefined;
};

const getForumUrl = (href: string | null) => {
  if (!href) {
    return undefined;
  }

  try {
    const url = new URL(href, GZK_URL);
    return url.origin === GZK_URL ? url : undefined;
  } catch {
    return undefined;
  }
};

const getProfileFieldElement = (parent: ParentNode | null, label: string): Element | undefined => {
  const fieldLabel = Array.from(parent?.querySelectorAll('dt') || []).find((element) => {
    return element.textContent?.trim().toUpperCase() === label.toUpperCase();
  });
  const fieldValue = fieldLabel?.nextElementSibling;

  if (fieldValue?.tagName !== 'DD') {
    return undefined;
  }

  return fieldValue;
};

const getProfileField = (parent: ParentNode | null, label: string): string | undefined => {
  return getProfileFieldElement(parent, label)?.textContent?.trim() || undefined;
};

const parseProfileStatistic = (statistics: Element | null, selector: string) => {
  const value = statistics?.querySelector(selector);

  return {
    count: value?.textContent?.trim() || undefined,
    publicList: Boolean(value?.querySelector('a[href]')),
    title: value?.querySelector('[title]')?.getAttribute('title') || undefined,
  };
};

const isRedundantLegacyIdLink = (node: Element): boolean => {
  const nextElement = node.nextElementSibling;
  return node.matches(SELECTOR_USER_LEGACY_ID) && nextElement?.matches(SELECTOR_USER_DISPLAY_NAME) === true;
};

const getMessageTitleParts = (element: Element | null): MetadataLink[] => {
  return Array.from(element?.childNodes || []).flatMap((node): MetadataLink[] => {
    if (node.nodeType === Node.TEXT_NODE) {
      return [{ text: node.textContent?.trim() || '' }];
    }

    if (!(node instanceof Element) || node.matches('script, style')) {
      return [];
    }

    if (node.matches('a')) {
      if (isRedundantLegacyIdLink(node)) {
        return [];
      }

      const url = getForumUrl(node.getAttribute('href'));

      return [
        {
          text: node.textContent || '',
          href: url ? `${url.pathname}${url.search}${url.hash}` : undefined,
        },
      ];
    }

    return getMessageTitleParts(node);
  });
};

const getMessageReplyType = (noticeKind: string | undefined, title: string): ReplyType | undefined => {
  if (noticeKind === NoticeKind.Reply) {
    return ReplyType.Topic;
  }

  if (noticeKind === NoticeKind.Mention) {
    return ReplyType.Mention;
  }

  if (noticeKind !== undefined) {
    return undefined;
  }

  if (title.includes('回复了你的主题')) {
    return ReplyType.Topic;
  }

  if (title.includes('中提到了你')) {
    return ReplyType.Mention;
  }

  return undefined;
};

const parseProfileFollowed = (profile: Element) => {
  const control = profile.querySelector('.gzk-profile-follow');

  if (!control) {
    return false;
  }

  const pressed = control.getAttribute('aria-pressed');

  if (pressed === 'true' || pressed === 'false') {
    return pressed === 'true';
  }

  if (control.classList.contains('is-following')) {
    return true;
  }

  const label = control.textContent?.replace(/\s+/g, '');
  return label === '已关注' || label === '取消关注';
};

export const parseUserInfo = (htmlStr: string): UserInfo => {
  const userDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const profile = userDocument.querySelector('.user-page > .profile');

  if (!profile) {
    throw new Error(t('floatUserInfo.parseFailed'));
  }

  const uid = getProfileField(profile, 'ID');
  const membership = profile.querySelector('.user-number');
  const memberNo = membership?.textContent?.match(/第\s*(\d+)\s*号成员/)?.[1];
  const joinedAt = membership?.querySelector('time')?.getAttribute('datetime') ?? membership?.textContent;
  const checkInTime = joinedAt?.match(/\d{4}-\d{2}-\d{2}/)?.[0];

  if (!uid || !memberNo) {
    throw new Error(t('floatUserInfo.parseFailed'));
  }

  const identity = profile.querySelector('.gzk-profile-identity');
  const display = identity?.querySelector('.gzk-card-display');
  const displayName = display?.querySelector<HTMLAnchorElement>(`:scope > ${SELECTOR_USER_DISPLAY_NAME}`);
  const statistics = userDocument.querySelector('.sidebar-right .user-page > .usercard > .ui-content');
  const topics = parseProfileStatistic(statistics, '.status-topic > strong');
  const replies = parseProfileStatistic(statistics, '.status-reply > strong');
  const favorites = parseProfileStatistic(statistics, '.status-favorite > strong');

  const sidebarSections = Array.from(userDocument.querySelectorAll('.sidebar-right .user-page > .self-introduction'));
  const introduction = sidebarSections.find((section) => {
    return getElementText(section, ':scope > .ui-header > .title') === '自我介绍';
  });

  const blocked = sidebarSections.some((section) => {
    return Boolean(section.querySelector(`a[href="/u/${memberNo}/unblock"]`));
  });

  return {
    uid,
    nickname: displayName?.dataset.displayName?.trim() || undefined,
    online: Boolean(identity?.querySelector('.gzk-online')),
    gender: identity?.querySelector('.gzk-profile-gender')?.getAttribute('aria-label')?.trim() || undefined,
    generation: getElementText(identity, '.gzk-profile-generation'),
    signature: getElementText(profile, '.gzk-card-signature'),
    bio: getElementText(introduction ?? null, ':scope > .ui-content'),
    email: getProfileField(profile, 'Email'),
    blog: parseMetadataLink(getProfileFieldElement(profile, 'Blog')?.querySelector('a[href]')),
    directMessageLink: parseMetadataLink(profile.querySelector(SELECTOR_PROFILE_DIRECT_MESSAGE_LINK)),
    creditLevel: parseMetadataLink(identity?.querySelector(SELECTOR_CREDIT_LEVEL)),
    adminTitle: parseAdminTitle(identity),
    builderTitle: parseBuilderTitle(identity),
    proBadge: parseMetadataLink(display?.querySelector(SELECTOR_USER_PRO_BADGE)),
    avatarUrl: profile.querySelector('.gzk-profile-avatar > img')?.getAttribute('src') || undefined,
    memberNo,
    checkInTime,
    topicNumber: topics.count,
    replyNumber: replies.count,
    favoriteNumber: favorites.count,
    topicListPublic: topics.publicList,
    replyListPublic: replies.publicList,
    favoriteListPublic: favorites.publicList,
    topicListTitle: topics.title,
    replyListTitle: replies.title,
    favoriteListTitle: favorites.title,
    creditValue: getElementText(statistics, '.status-reputation > strong'),
    followed: parseProfileFollowed(profile),
    blocked,
  };
};

export const parseEditedReply = (htmlStr: string): string => {
  const replyDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  return replyDocument.querySelector('textarea')?.value || '';
};

export const parseEditedTopic = (htmlStr: string): TopicEditData => {
  const topicDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const titleElement = topicDocument.querySelector<HTMLInputElement>('input[name="title"]');
  const pollEditor = topicDocument.querySelector<HTMLElement>('[data-poll-editor]');
  const toggle = pollEditor?.querySelector<HTMLInputElement>('[data-enable]');
  const pollFields = pollEditor?.querySelector<HTMLFieldSetElement>('[data-fields]');
  let pollRequired = pollEditor?.dataset.edit === '1';

  if (toggle) {
    pollRequired = toggle.checked && toggle.disabled;
  }

  const pollLocked = !!pollEditor && (!toggle || !!pollFields?.disabled);
  const data: TopicEditData = {
    title: titleElement?.value ?? '',
    content: topicDocument.querySelector<HTMLTextAreaElement>('textarea[name="content"]')?.value ?? '',
    allowPoll: !!toggle && !toggle.disabled,
    pollRequired,
    pollLocked,
  };

  if (!pollEditor) {
    return data;
  }

  data.poll = createPollDraft();
  data.poll.enabled = pollRequired || !!toggle?.checked;

  if (!data.poll.enabled) {
    return data;
  }

  data.poll = parsePollDraft(pollEditor.dataset.value || '{}', pollRequired);

  return data;
};

export const parseUserMessageList = (htmlStr: string): UserMessage[] => {
  const messageDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const messageElements = messageDocument.querySelectorAll<HTMLElement>('.notification-item');

  return Array.from(messageElements).map((messageElement): UserMessage => {
    const titleElement = messageElement.querySelector('.main .title');
    const avatarElement = messageElement.querySelector<HTMLImageElement>(
      `:scope > .gzk-notice-avatar-wrap ${SELECTOR_USER_AVATAR}, :scope > ${SELECTOR_USER_AVATAR}`,
    );
    const userElement = titleElement?.querySelector<HTMLAnchorElement>(SELECTOR_USER_LINK);
    const displayNameElement = titleElement?.querySelector<HTMLAnchorElement>(SELECTOR_USER_DISPLAY_NAME);
    const userLink = userElement?.getAttribute('href') || undefined;
    const topicElement = titleElement?.querySelector<HTMLAnchorElement>(SELECTOR_TOPIC_LINK);
    const noticeKind = messageElement.getAttribute('data-notice-kind') || undefined;

    return {
      uid: displayNameElement?.dataset.username?.trim() || userLink?.match(/^\/u\/(.+)$/)?.[1],
      displayName: displayNameElement?.dataset.displayName?.trim() || undefined,
      userLink,
      avatarUrl: avatarElement?.getAttribute('src') || undefined,
      noticeKind,
      titleParts: getMessageTitleParts(titleElement),
      createdTime: getElementText(messageElement, '.gzk-notice-time'),
      topicTitle: topicElement?.textContent?.trim() || undefined,
      topicLink: topicElement?.getAttribute('href') || undefined,
      replyType: getMessageReplyType(noticeKind, titleElement?.textContent || ''),
      replyContent: messageElement.querySelector('.content')?.innerHTML,
    };
  });
};

export const parseSearchTopicResult = (htmlStr: string): SearchTopicResult => {
  const searchDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const searchElement = searchDocument.querySelector('.gzk-search');

  if (!searchElement) {
    throw new Error('解析搜索结果失败');
  }

  const statusText = getElementText(searchElement, '.search-status') || '';
  const elapsedMilliseconds = statusText.match(/(\d+)\s*(?:ms|毫秒)/)?.[1];
  const query = searchElement.querySelector<HTMLInputElement>('input[name="q"]')?.value || '';

  const paginationLinks = Array.from(searchElement.querySelectorAll<HTMLAnchorElement>('.search-pages a'));
  const previousPageLink = paginationLinks.find((link) => {
    return link.textContent?.includes('上一页');
  });
  const nextPageLink = paginationLinks.find((link) => {
    return link.textContent?.includes('下一页');
  });

  const resultElements = searchElement.querySelectorAll<HTMLElement>('.search-results > .result');
  const list = Array.from(resultElements).map((resultElement): SearchTopicItem => {
    const titleElement = resultElement.querySelector<HTMLAnchorElement>('h3 > a, h2 > a');
    const link = titleElement?.getAttribute('href') || undefined;
    const nodeElement = resultElement.querySelector<HTMLAnchorElement>('.meta a[href^="/node/"]');
    const authorElement = resultElement.querySelector<HTMLAnchorElement>('.meta a[href^="/u/"]');
    const authorLink = authorElement?.getAttribute('href') || undefined;
    const metaText = getElementText(resultElement, '.meta') || '';
    const isReply = link?.startsWith('/search/reply/') === true;

    return {
      title: highlightSearchKeywords(titleElement, query),
      link,
      topicId: link?.match(/^\/t\/(\d+)/)?.[1],
      replyId: link?.match(/^\/search\/reply\/(\d+)/)?.[1],
      nodeName: nodeElement?.textContent?.trim() || undefined,
      nodeLink: nodeElement?.getAttribute('href') || undefined,
      authorId: authorLink?.match(/^\/u\/(.+)$/)?.[1],
      authorLink,
      createdTime: metaText.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)?.[0],
      matchType: isReply ? SearchResultType.Reply : SearchResultType.Topic,
      excerpt: resultElement.querySelector('.excerpt')?.innerHTML || undefined,
    };
  });

  return {
    query,
    page: Number(statusText.match(/第\s*(\d+)\s*页/)?.[1] || 1),
    elapsedMilliseconds: elapsedMilliseconds === undefined ? undefined : Number(elapsedMilliseconds),
    emptyMessage: getElementText(searchElement, '.empty'),
    notice: getElementText(searchElement, '.notice'),
    previousPage: getSearchPageNumber(previousPageLink),
    nextPage: getSearchPageNumber(nextPageLink),
    list,
  };
};

export const parseSearchNodeOptions = (htmlStr: string): SearchNodeOption[] => {
  const searchDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const optionElements = searchDocument.querySelectorAll<HTMLOptionElement>('.gzk-search select[name="node"] option');

  return Array.from(optionElements).flatMap((optionElement): SearchNodeOption[] => {
    const value = Number(optionElement.value);
    const label = optionElement.textContent?.trim();

    if (!Number.isInteger(value) || value <= 0 || !label) {
      return [];
    }

    return [{ value, label }];
  });
};

export const parseNodeList = (htmlStr: string): TreeNode[] => {
  const nodeDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const nodeGroupElements = nodeDocument.querySelectorAll('.nodes-cloud > ul > li, #gzk-nodes-browse-view > ul > li');

  return Array.from(nodeGroupElements).map((groupElement): TreeNode => {
    const label = getElementText(groupElement, ':scope > label');
    const children = Array.from(groupElement.querySelectorAll<HTMLAnchorElement>('.nodes > a[href^="/node/"]')).map(
      (nodeElement): TreeNode => {
        const href = nodeElement.getAttribute('href') || '';

        return {
          value: href.slice('/node/'.length),
          label: nodeElement.textContent?.trim(),
        };
      },
    );

    return {
      value: label,
      label,
      children,
    };
  });
};

export const parseBlockedUserList = (htmlStr: string): string[] => {
  const blockedUserDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const userElements = blockedUserDocument.querySelectorAll<HTMLAnchorElement>('.username a[href^="/u/"]');

  return Array.from(userElements).flatMap((userElement) => {
    const uid = userElement.getAttribute('href')?.match(/^\/u\/(.+)$/)?.[1];
    return uid ? [uid] : [];
  });
};

export const parseTopicDeleteForm = (htmlStr: string, path: string): { action: string; body: URLSearchParams } => {
  const pageUrl = new URL(path, GZK_URL);
  const formDocument = new DOMParser().parseFromString(htmlStr, 'text/html');
  const forms = formDocument.querySelectorAll<HTMLFormElement>('form[method="post" i][action]');

  for (const form of forms) {
    const action = form.getAttribute('action')?.trim();

    if (!action) {
      continue;
    }

    let actionUrl: URL;

    try {
      actionUrl = new URL(action, pageUrl);
    } catch {
      continue;
    }

    if (actionUrl.origin !== pageUrl.origin || actionUrl.pathname !== pageUrl.pathname) {
      continue;
    }

    const body = new URLSearchParams();

    new FormData(form).forEach((value, name) => {
      if (typeof value === 'string') {
        body.append(name, value);
      }
    });

    if (body.get('_xsrf') && body.get('confirm_delete')) {
      return {
        action: actionUrl.pathname + actionUrl.search,
        body,
      };
    }
  }

  throw new Error(t('enhancedTopic.deleteTopicFormUnavailable'));
};

export const checkAlertInfo = (
  htmlStr: string,
  formPath?: string,
  failureMessage: string = t('enhancedTopic.createTopicFailed'),
): void => {
  const formDocument = new DOMParser().parseFromString(htmlStr, 'text/html');

  if (formPath) {
    const topicForm = Array.from(formDocument.forms).find((form) => {
      const action = form.getAttribute('action');

      return action === formPath || (!action && !!form.querySelector('input[name="title"]'));
    });

    const error = formDocument.querySelector('.alert.alert-danger');

    if (topicForm && error) {
      throw new Error(error.textContent?.trim() || failureMessage);
    }

    const addons = topicForm?.querySelector(SELECTOR_TOPIC_ADDONS);

    if (addons) {
      const message = addons.querySelector('[role="alert"]:not(:empty)')?.textContent?.trim();
      throw new Error(message || failureMessage);
    }
  }

  const formElement = Array.from(formDocument.querySelectorAll('form')).find((element) => {
    return element.querySelector('textarea') && element.querySelector('.alert.alert-danger');
  });
  const alertItems = formElement?.querySelectorAll('.alert.alert-danger > li') || [];

  if (alertItems.length) {
    const alertInfo = Array.from(alertItems)
      .map((item) => item.textContent?.trim())
      .filter((item): item is string => Boolean(item))
      .join('，');
    throw new Error(alertInfo);
  }
};
