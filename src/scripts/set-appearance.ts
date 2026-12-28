import { browser } from 'wxt/browser';

import {
  getStorage,
  isSystemDarkMode,
  shouldBeDarkMode,
  updateDarkModeClass,
  updateDarkTheme,
  updateLightTheme,
} from '@/utils';
import {
  DARK_MODE_CLASS,
  DARK_MODES,
  DARK_THEMES,
  FORUM_BASE_STYLE,
  FORUM_STYLE_ATTR,
  FORUM_THEME_ATTR,
  LIGHT_THEMES,
  OptionsKey,
  THEME_ATTR,
} from '@/constants';
import { SELECTOR_FORUM_RETRO_STYLE } from '@/constants/selector';

import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type { Appearance, Options } from '@/types';

const CACHE_KEY = 'gzkp-appearance';
const INITIALIZING_CLASS = 'gzkp-theme-initializing';

const getAppearance = (options: Options): Appearance => {
  return {
    mode: options[OptionsKey.DarkMode].mode,
    darkTheme: options[OptionsKey.DarkTheme].theme,
    lightTheme: options[OptionsKey.LightTheme].theme,
  };
};

const readAppearance = (): Appearance | undefined => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);

    if (!raw) {
      return;
    }

    // 论坛也能写入此缓存，只接受扩展支持的模式和主题。
    const cached: Appearance = JSON.parse(raw);

    if (
      DARK_MODES.includes(cached.mode) &&
      DARK_THEMES.includes(cached.darkTheme) &&
      LIGHT_THEMES.includes(cached.lightTheme)
    ) {
      return cached;
    }
  } catch {
    // 站点存储被禁用或缓存损坏时，等待扩展配置。
  }
};

const cacheAppearance = (appearance: Appearance) => {
  try {
    const value = JSON.stringify(appearance);

    if (localStorage.getItem(CACHE_KEY) !== value) {
      localStorage.setItem(CACHE_KEY, value);
    }
  } catch {
    // 站点存储不可用时仍能正常应用主题。
  }
};

const setTheme = (appearance: Appearance) => {
  const isDark = shouldBeDarkMode(appearance.mode, isSystemDarkMode());
  updateDarkModeClass(isDark);

  if (isDark) {
    updateDarkTheme(appearance.darkTheme);
  } else {
    updateLightTheme(appearance.lightTheme);
  }
};

const setupThemeTransitions = (ctx: ContentScriptContext) => {
  const root = document.documentElement;
  let frame = 0;
  let timeout = 0;
  let initializing = true;

  const resume = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    root.classList.remove(INITIALIZING_CLASS);
  };

  const pause = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    root.classList.add(INITIALIZING_CLASS);
    timeout = window.setTimeout(resume, 2000);
  };

  pause();

  ctx.onInvalidated(resume);

  const waitForStyles = () => {
    if (!root.classList.contains(INITIALIZING_CLASS)) {
      return;
    }

    // 保留禁用过渡的状态直到主题样式完成一次绘制。
    if (getComputedStyle(root).getPropertyValue('--gzkp-theme-initializing')) {
      frame = requestAnimationFrame(resume);
      return;
    }

    frame = requestAnimationFrame(waitForStyles);
  };

  const scheduleResume = () => {
    initializing = false;
    frame = requestAnimationFrame(waitForStyles);
  };

  const finishInitialization = () => {
    if (document.readyState === 'loading') {
      ctx.addEventListener(document, 'DOMContentLoaded', scheduleResume, { once: true });
      return;
    }

    scheduleResume();
  };

  const onThemeChange = () => {
    if (initializing) {
      return;
    }

    pause();
    scheduleResume();
  };

  return {
    finishInitialization,
    onThemeChange,
  };
};

const overrideForumStyle = (context: ContentScriptContext, onThemeChange: () => void) => {
  const root = document.documentElement;
  let currentTheme = root.getAttribute(THEME_ATTR);
  let originalStyle: string | null | undefined;
  const originalMedia = new Map<HTMLLinkElement, string | null>();

  const restoreForumStyle = () => {
    for (const [sheet, media] of originalMedia) {
      if (media === null) {
        sheet.removeAttribute('media');
      } else {
        sheet.media = media;
      }
    }

    originalMedia.clear();

    if (originalStyle === undefined) {
      return;
    }

    if (originalStyle === null) {
      root.removeAttribute(FORUM_STYLE_ATTR);
    } else {
      root.setAttribute(FORUM_STYLE_ATTR, originalStyle);
    }

    originalStyle = undefined;
  };

  const syncForumStyle = () => {
    if (!root.hasAttribute(THEME_ATTR)) {
      restoreForumStyle();
      return;
    }

    // 强制刷新时 Chrome 可能仍应用已标记 disabled 的怀旧样式，改用媒体条件隔离。
    const sheets = document.querySelectorAll<HTMLLinkElement>(SELECTOR_FORUM_RETRO_STYLE);

    for (const sheet of sheets) {
      if (!originalMedia.has(sheet)) {
        originalMedia.set(sheet, sheet.getAttribute('media'));
      }

      if (sheet.media !== 'not all') {
        sheet.media = 'not all';
      }
    }

    const currentStyle = root.getAttribute(FORUM_STYLE_ATTR);

    // 现代经典和缺省样式都会覆盖扩展配色，暂用怀旧经典作为基础。
    if (originalStyle === undefined || currentStyle !== FORUM_BASE_STYLE) {
      originalStyle = currentStyle;
    }

    if (currentStyle !== FORUM_BASE_STYLE) {
      root.setAttribute(FORUM_STYLE_ATTR, FORUM_BASE_STYLE);
    }
  };

  const observer = new MutationObserver(() => {
    const theme = root.getAttribute(THEME_ATTR);

    // 多个组件可能重复写入同一主题，只在实际切换时暂停过渡。
    if (theme !== currentTheme) {
      currentTheme = theme;
      onThemeChange();
    }

    syncForumStyle();
  });

  observer.observe(root, {
    attributes: true,
    attributeFilter: [THEME_ATTR, FORUM_STYLE_ATTR],
  });

  // 缓存命中时主题属性可能早于 head 出现，等到 DOMContentLoaded 才禁用怀旧样式会闪白。
  const headObserver = new MutationObserver(() => {
    if (document.body || document.head?.querySelector(SELECTOR_FORUM_RETRO_STYLE)) {
      headObserver.disconnect();
      syncForumStyle();
    }
  });

  if (document.readyState === 'loading') {
    headObserver.observe(root, {
      childList: true,
      subtree: true,
    });

    context.addEventListener(document, 'DOMContentLoaded', () => {
      headObserver.disconnect();
      syncForumStyle();
    });
  }

  syncForumStyle();

  context.onInvalidated(() => {
    headObserver.disconnect();
    observer.disconnect();
    restoreForumStyle();
  });
};

const overrideForumTheme = (context: ContentScriptContext) => {
  const root = document.documentElement;
  const originalTheme = root.getAttribute(FORUM_THEME_ATTR);
  const originalBackground = root.style.getPropertyValue('background-color');
  const originalColorScheme = root.style.getPropertyValue('color-scheme');
  const backgroundPriority = root.style.getPropertyPriority('background-color');
  const colorSchemePriority = root.style.getPropertyPriority('color-scheme');
  const controlledClass = 'gzkp-theme-controlled';
  const hadControlledClass = root.classList.contains(controlledClass);
  // 一起玩的 SDK 读取论坛主题，并在属性变化时通知游戏。
  const isAppRunPage = /^\/apps\/[^/]+\/run\/?$/.test(location.pathname);

  const syncForumTheme = () => {
    const isDark = isAppRunPage && root.classList.contains(DARK_MODE_CLASS);
    const theme = isDark ? 'dark' : 'light';

    if (root.getAttribute(FORUM_THEME_ATTR) !== theme) {
      root.setAttribute(FORUM_THEME_ATTR, theme);
    }

    if (root.style.getPropertyValue('background-color')) {
      root.style.removeProperty('background-color');
    }

    if (root.style.getPropertyValue('color-scheme')) {
      root.style.removeProperty('color-scheme');
    }
  };

  const attributeFilter = [FORUM_THEME_ATTR, 'style'];

  if (isAppRunPage) {
    attributeFilter.push('class');
  }

  const observer = new MutationObserver(syncForumTheme);
  observer.observe(root, {
    attributes: true,
    attributeFilter,
  });
  root.classList.add(controlledClass);
  syncForumTheme();

  context.onInvalidated(() => {
    observer.disconnect();
    root.classList.toggle(controlledClass, hadControlledClass);

    if (originalTheme === null) {
      root.removeAttribute(FORUM_THEME_ATTR);
    } else {
      root.setAttribute(FORUM_THEME_ATTR, originalTheme);
    }

    root.style.setProperty('background-color', originalBackground, backgroundPriority);
    root.style.setProperty('color-scheme', originalColorScheme, colorSchemePriority);
  });
};

export const applyAppearance = async (ctx: ContentScriptContext): Promise<void> => {
  const { finishInitialization, onThemeChange } = setupThemeTransitions(ctx);
  const cached = readAppearance();

  overrideForumTheme(ctx);
  overrideForumStyle(ctx, onThemeChange);

  const hadDarkModeClass = document.documentElement.classList.contains(DARK_MODE_CLASS);
  const originalTheme = document.documentElement.getAttribute(THEME_ATTR);

  ctx.onInvalidated(() => {
    document.documentElement.classList.toggle(DARK_MODE_CLASS, hadDarkModeClass);

    if (originalTheme === null) {
      document.documentElement.removeAttribute(THEME_ATTR);
    } else {
      document.documentElement.setAttribute(THEME_ATTR, originalTheme);
    }
  });

  if (cached) {
    setTheme(cached);
  }

  const handleStorageChange = (changes: Record<string, { newValue?: unknown }>) => {
    const options = changes.options?.newValue as Options | undefined;

    if (options) {
      cacheAppearance(getAppearance(options));
    }
  };

  browser.storage.sync.onChanged.addListener(handleStorageChange);

  ctx.onInvalidated(() => {
    browser.storage.sync.onChanged.removeListener(handleStorageChange);
  });

  try {
    const { options } = await getStorage();

    if (ctx.isInvalid) {
      return;
    }

    const appearance = getAppearance(options);
    setTheme(appearance);
    cacheAppearance(appearance);
  } finally {
    if (!ctx.isInvalid) {
      finishInitialization();
    }
  }
};
