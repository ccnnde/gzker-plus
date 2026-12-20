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
  FORUM_BASE_STYLE,
  FORUM_STYLE_ATTR,
  FORUM_THEME_ATTR,
  OptionsKey,
  THEME_ATTR,
} from '@/constants';
import { SELECTOR_FORUM_RETRO_STYLE } from '@/constants/selector';

import type { ContentScriptContext } from 'wxt/utils/content-script-context';

const overrideForumStyle = (context: ContentScriptContext) => {
  const root = document.documentElement;
  let originalStyle: string | null | undefined;
  let retroSheet: HTMLLinkElement | null = null;

  const restoreForumStyle = () => {
    if (retroSheet) {
      retroSheet.disabled = false;
      retroSheet = null;
    }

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

    // 账号保存怀旧经典后，论坛还会额外加载一份带强制覆盖的样式表。
    const sheet = document.querySelector<HTMLLinkElement>(SELECTOR_FORUM_RETRO_STYLE);

    if (sheet && !sheet.disabled) {
      sheet.disabled = true;
      retroSheet = sheet;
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

  const observer = new MutationObserver(syncForumStyle);

  observer.observe(root, {
    attributes: true,
    attributeFilter: [THEME_ATTR, FORUM_STYLE_ATTR],
  });

  // document_start 执行时，主题样式表可能尚未解析。
  context.addEventListener(document, 'DOMContentLoaded', syncForumStyle);

  syncForumStyle();

  context.onInvalidated(() => {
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

export const applyAppearance = async (ctx: ContentScriptContext) => {
  overrideForumTheme(ctx);
  overrideForumStyle(ctx);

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

  const { options } = await getStorage();

  if (ctx.isInvalid) {
    return;
  }

  const { mode } = options[OptionsKey.DarkMode];
  const isDark = shouldBeDarkMode(mode, isSystemDarkMode());

  updateDarkModeClass(isDark);

  // 应用对应主题
  if (isDark) {
    const { theme } = options[OptionsKey.DarkTheme];
    updateDarkTheme(theme);
  } else {
    const { theme } = options[OptionsKey.LightTheme];
    updateLightTheme(theme);
  }
};
