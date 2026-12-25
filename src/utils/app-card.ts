import { t } from '@/i18n';
import { GZK_URL } from '@/constants';
import { SELECTOR_APP_CARD } from '@/constants/selector';

import chevronRightIcon from '@/assets/icons/chevron-right.svg?raw';

import type { AppCardData, AppCardLink } from '@/types';

const APP_PATH = /^\/apps\/([a-z][a-z0-9-]{2,47})(\/run)?\/?$/;
const RESERVED_SLUGS = new Set(['developer', 'docs', 'admin', 'run', 'sdk', 'security-review']);
const EXCLUDED = `pre, code, textarea, script, style, iframe, [contenteditable="true"], ${SELECTOR_APP_CARD}`;
const DEFAULT_SANDBOX = 'https://sandbox.weplaytogether.fun';
const DEFAULT_ICON = `${GZK_URL}/static/apps/default-cover.svg`;
const CACHE_TTL = 120_000;
const MAX_CACHED_APPS = 100;
const MAX_CARDS = 20;
const MAX_CONCURRENT = 4;

const cachedApps = new Map<string, { expires: number; request: Promise<AppCardData | undefined> }>();
const attemptedLinks = new WeakMap<HTMLAnchorElement, string>();
const queue: (() => void)[] = [];
let activeRequests = 0;
let sandboxCache: { expires: number; request: Promise<string> } | undefined;

const fetchJson = async (path: string): Promise<unknown> => {
  if (activeRequests >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => {
      queue.push(resolve);
    });
  }

  activeRequests += 1;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, 8000);

  try {
    const response = await fetch(`${GZK_URL}${path}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return undefined;
    }

    return await response.json();
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
    activeRequests -= 1;
    queue.shift()?.();
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const getData = (payload: unknown): Record<string, unknown> | undefined => {
  if (!isRecord(payload) || payload.ok !== true || !isRecord(payload.data)) {
    return undefined;
  }

  return payload.data;
};

const isSafeSandbox = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^https:\/\/[a-z0-9.-]+$/i.test(value)) {
    return false;
  }

  try {
    const host = new URL(value).hostname.toLowerCase();
    return Boolean(host) && host !== 'guozaoke.com' && !host.endsWith('.guozaoke.com');
  } catch {
    return false;
  }
};

const getSandbox = (): Promise<string> => {
  if (!sandboxCache || sandboxCache.expires <= Date.now()) {
    sandboxCache = {
      expires: Date.now() + 600_000,
      request: fetchJson('/api/apps/v1/status').then((payload) => {
        const sandbox = getData(payload)?.sandbox;
        return isSafeSandbox(sandbox) ? sandbox : DEFAULT_SANDBOX;
      }),
    };
  }

  return sandboxCache.request;
};

const isIconPath = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_./-]{1,180}$/.test(value)) {
    return false;
  }

  return (
    /\.(?:png|jpe?g|webp)$/i.test(value) &&
    value.split('/').every((part) => {
      return part !== '' && part !== '.' && part !== '..';
    })
  );
};

const resolveApp = (slug: string): Promise<AppCardData | undefined> => {
  const cached = cachedApps.get(slug);

  if (cached && cached.expires > Date.now()) {
    return cached.request;
  }

  if (cachedApps.size >= MAX_CACHED_APPS) {
    const oldest = cachedApps.keys().next().value;

    if (oldest) {
      cachedApps.delete(oldest);
    }
  }

  const request = Promise.all([fetchJson(`/api/apps/v1/apps/${encodeURIComponent(slug)}`), getSandbox()]).then(
    ([payload, sandbox]): AppCardData | undefined => {
      const data = getData(payload);

      if (!data || (data.state && data.state !== 'published') || typeof data.name !== 'string' || !data.name.trim()) {
        return undefined;
      }

      if (typeof data.slug !== 'string' || !/^[a-z][a-z0-9-]{2,47}$/.test(data.slug) || RESERVED_SLUGS.has(data.slug)) {
        return undefined;
      }

      const manifest = isRecord(data.manifest) ? data.manifest : {};
      const icon = isIconPath(manifest.icon) ? manifest.icon : data.icon;
      const hasIcon = isIconPath(icon) && typeof data.digest === 'string' && /^[0-9a-f]{64}$/.test(data.digest);

      return {
        slug: data.slug,
        name: data.name.trim(),
        description: typeof data.description === 'string' ? data.description.trim() : '',
        icon: hasIcon ? `${sandbox}/releases/${data.digest}/${icon}` : DEFAULT_ICON,
      };
    },
  );

  cachedApps.set(slug, {
    expires: Date.now() + CACHE_TTL,
    request,
  });

  return request;
};

const parseAppLink = (value: string): AppCardLink | undefined => {
  if (value.length > 2048 || /[\s\\\x00-\x1f\x7f]/.test(value)) {
    return undefined;
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return undefined;
  }

  if (
    !/^https?:$/.test(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    !['guozaoke.com', 'www.guozaoke.com'].includes(url.hostname)
  ) {
    return undefined;
  }

  const match = url.pathname.match(APP_PATH);
  const slug = match?.[1];

  if (!slug || RESERVED_SLUGS.has(slug)) {
    return undefined;
  }

  return {
    slug,
    run: Boolean(match?.[2]),
  };
};

const buildCard = (app: AppCardData, link: AppCardLink, onResize?: () => void): HTMLAnchorElement => {
  const card = document.createElement('a');
  card.className = 'gzkp-app-card';
  card.href = `${GZK_URL}/apps/${app.slug}${link.run ? '/run' : ''}`;
  card.target = '_blank';
  card.rel = 'noopener noreferrer';
  card.setAttribute('aria-label', `${t('enhancedTopic.playTogether')}: ${app.name}`);

  const icon = document.createElement('img');
  icon.className = 'gzkp-app-card-icon';
  icon.alt = '';
  icon.width = 56;
  icon.height = 56;
  icon.loading = 'lazy';
  icon.decoding = 'async';
  icon.referrerPolicy = 'no-referrer';
  icon.crossOrigin = 'anonymous';
  icon.addEventListener('load', () => {
    onResize?.();
  });
  icon.addEventListener(
    'error',
    () => {
      icon.src = DEFAULT_ICON;
      onResize?.();
    },
    { once: true },
  );
  icon.src = app.icon;

  const body = document.createElement('span');
  body.className = 'gzkp-app-card-body';

  const head = document.createElement('span');
  head.className = 'gzkp-app-card-head';

  const title = document.createElement('span');
  title.className = 'gzkp-app-card-title';
  title.textContent = app.name;
  title.title = app.name;

  const badge = document.createElement('span');
  badge.className = 'gzkp-app-card-badge';
  badge.textContent = t('enhancedTopic.playTogether');

  head.append(title, badge);
  body.append(head);

  if (app.description) {
    const description = document.createElement('span');
    description.className = 'gzkp-app-card-description';
    description.textContent = app.description;
    description.title = app.description;
    body.append(description);
  }

  const { documentElement: arrow } = new DOMParser().parseFromString(chevronRightIcon, 'image/svg+xml');
  arrow.classList.add('gzkp-app-card-arrow');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.setAttribute('focusable', 'false');
  card.append(icon, body, arrow);
  return card;
};

export const mountAppCards = (root: HTMLElement, onResize?: () => void): void => {
  // 首次打开时正文可能已被论坛脚本转换，统一重新走扩展的卡片和主题样式。
  root.querySelectorAll<HTMLAnchorElement>('a.gzk-app-card[data-gzk-app-slug]').forEach((card) => {
    const value = card.getAttribute('href') || '';
    const href = value.startsWith('/apps/') ? `${GZK_URL}${value}` : value;

    if (!parseAppLink(href) || card.parentElement?.closest(EXCLUDED)) {
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.textContent = href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    card.replaceWith(anchor);
  });

  const anchors = root.querySelectorAll<HTMLAnchorElement>('a[href]');
  const attemptedCount = Array.from(anchors).filter((anchor) => {
    return attemptedLinks.get(anchor) === anchor.getAttribute('href');
  }).length;
  let count = root.querySelectorAll('.gzkp-app-card').length + attemptedCount;

  anchors.forEach((anchor) => {
    const href = anchor.getAttribute('href') || '';

    if (
      count >= MAX_CARDS ||
      attemptedLinks.get(anchor) === href ||
      anchor.children.length ||
      anchor.closest(EXCLUDED)
    ) {
      return;
    }

    const link = parseAppLink(href);
    const text = anchor.textContent?.trim() || '';
    const textLink = parseAppLink(text) || parseAppLink(`https://${text}`);

    if (!link || !textLink || link.slug !== textLink.slug || link.run !== textLink.run) {
      return;
    }

    count += 1;
    attemptedLinks.set(anchor, href);

    resolveApp(link.slug).then((app) => {
      if (!app || !root.isConnected || !root.contains(anchor) || anchor.getAttribute('href') !== href) {
        return;
      }

      anchor.replaceWith(buildCard(app, link, onResize));
      onResize?.();
    });
  });
};
