import { SELECTOR_NODE_LINK, SELECTOR_TOPIC_LINK, SELECTOR_USER_LINK } from './selector';
import { GZK_URL } from './url';

import type { ElementPositionAndSize, Options, StorageSettings } from '@/types';

export { GZK_URL };

export const TOPIC_CREATE_PATH = '/t/create/';
export const TOPIC_DELETE_PATH = '/t/destory/';
export const TOPIC_EDIT_PATH = '/t/edit/';

export const GZK_IMAGE_HOST_SETTINGS_URL = `${GZK_URL}/setting/image-host`;

/**
 * 过早客论坛地址匹配模式
 */
export const GZK_URL_PATTERN = '*://www.guozaoke.com/*';

/**
 * 过早客官方 AI 智能体用户名
 */
export const GZK_AI_AGENT_UID = 'huanxituo';

export const BILI_IMAGE_HOST_ORIGIN = 'https://api.bilibili.com';

export const BILI_IMAGE_PAGE_ORIGIN = 'https://www.bilibili.com';

export const BILI_IMAGE_UPLOAD_PATH = '/gzk-img-upload';

export const SM_IMAGE_HOST_ORIGIN = 'https://s.ee';

/**
 * 根组件类名前缀
 */
export const APP_ROOT_CLASS_PREFIX = 'gzkp-app-';

/**
 * Loading 暗色背景
 */
export const LOADING_BACKGROUND_DARK = 'rgba(0, 0, 0, 0.7)';

/**
 * 下载授权窗口状态存储键
 */
export const DOWNLOAD_WINDOW_STATE_KEY = 'downloadPermissionWindowState';

/**
 * Options 页面标签页状态存储键
 */
export const OPTIONS_PAGE_TAB_STATE_KEY = 'optionsPageTabState';

/**
 * 右键菜单 ID
 */
export const GzkCtxMenuIds = {
  Root: 'root',
  OpenExtOptions: 'open-ext-options',
  BlockKeyword: 'block-keyword',
  Base64Decode: 'base64-decode',
};

/**
 * 关键字屏蔽最大长度
 */
export const BLOCK_KEYWORD_MAX = 40;

export const EXT_CONFIG_FILENAME_PREFIX = 'gzker-plus-config';

export const EXT_CONFIG_VERSION = 1;

/**
 * Options 页面路由名称
 */
export const enum OptionsRouteNames {
  BasicSetting = 'basicSetting',
  BlockedTopics = 'blockedTopics',
  BiliImages = 'biliImages',
  ImageHosting = 'imageHosting',
  ChangeLog = 'changeLog',
  About = 'about',
}

/**
 * Options 页面路由路径
 */
export const OptionsRoutePaths: Record<OptionsRouteNames, string> = {
  [OptionsRouteNames.BasicSetting]: '/basic-setting',
  [OptionsRouteNames.BlockedTopics]: '/blocked-topics',
  [OptionsRouteNames.BiliImages]: '/bili-images',
  [OptionsRouteNames.ImageHosting]: '/image-hosting',
  [OptionsRouteNames.ChangeLog]: '/change-log',
  [OptionsRouteNames.About]: '/about',
};

/**
 * 扩展发送和接受的消息类型
 */
export const enum ExtensionMessageType {
  OpenOptionsPage,
  UploadImg,
  UploadBiliImg,
  DownloadImg,
  DownloadImgSuccess,
  CloseBiliImgTab,
  BlockKeyword,
  Base64Decode,
  CheckOptionalPermission,
  OpenUploadWindow,
  FocusUploadWindow,
  UploadPermissionResolved,
}

export const enum OptionalPermissionCapability {
  DownloadImage = 'downloadImage',
  UploadBiliImage = 'uploadBiliImage',
  UploadSmmsImage = 'uploadSmmsImage',
}

/**
 * 多语言类型
 */
export const enum LanguageType {
  ZH = 'zh',
  EN = 'en',
}

export const enum LinkElementType {
  Topic = 'topic',
  User = 'user',
  Node = 'node',
}

export const LinkElementSelector: Record<LinkElementType, string> = {
  [LinkElementType.Topic]: SELECTOR_TOPIC_LINK,
  [LinkElementType.User]: SELECTOR_USER_LINK,
  [LinkElementType.Node]: SELECTOR_NODE_LINK,
};

export const enum DialogType {
  TopicViewer = 'topicViewer',
  TopicEditor = 'topicEditor',
  ReplyEditor = 'replyEditor',
}

export const enum GzkInfoType {
  GzkLogo = 'gzkLogo',
  Profile = 'profile',
  TabIcon = 'tabIcon',
  TabTitle = 'tabTitle',
}

export const GzkInfoHideClass: Partial<Record<GzkInfoType, string>> = {
  [GzkInfoType.GzkLogo]: 'gzkp-hide-logo',
  [GzkInfoType.Profile]: 'gzkp-hide-profile',
};

export const enum BellStyle {
  None = 'none',
  Normal = 'normal',
  BadgeDot = 'badgeDot',
  BadgeNum = 'badgeNum',
}

export const enum DarkMode {
  Off = 'off',
  On = 'on',
  System = 'system',
}

export const DARK_MODE_CLASS = 'gzkp-dark';

export const enum DarkTheme {
  Default = 'default',
  Soft = 'soft',
}

export const enum LightTheme {
  Default = 'default',
  Solarized = 'solarized',
  TokyoNight = 'tokyo-night',
}

export const DARK_MODES = [DarkMode.Off, DarkMode.On, DarkMode.System] as const;
export const DARK_THEMES = [DarkTheme.Default, DarkTheme.Soft] as const;
export const LIGHT_THEMES = [LightTheme.Default, LightTheme.Solarized, LightTheme.TokyoNight] as const;

export const THEME_ATTR = 'data-gzkp-theme';

export const FORUM_THEME_ATTR = 'data-theme';

export const FORUM_STYLE_ATTR = 'data-custom-css';

export const FORUM_BASE_STYLE = 'retro';

export const enum ReplyType {
  Topic = 'topic',
  Mention = 'mention',
}

export const enum NoticeKind {
  Mention = '0',
  Reply = '1',
  Follow = '6',
}

export const enum ImageHostingPlatform {
  Gzk = 'gzk',
  Smms = 'smms',
  Bili = 'bili',
}

export const enum NestedReplyDisplay {
  Off = 'off',
  Indent = 'indent',
  Align = 'align',
}

export const NESTED_REPLY_DISPLAY_MODES = [
  NestedReplyDisplay.Off,
  NestedReplyDisplay.Indent,
  NestedReplyDisplay.Align,
] as const;

export const enum ReplyPreloadMode {
  NoPreload = 'noPreload',
  OnePage = 'onePage',
  TwoPages = 'twoPages',
  ThreePages = 'threePages',
  FourPages = 'fourPages',
}

export const REPLY_PRELOAD_PAGE_COUNT: Record<ReplyPreloadMode, number> = {
  [ReplyPreloadMode.NoPreload]: 1,
  [ReplyPreloadMode.OnePage]: 2,
  [ReplyPreloadMode.TwoPages]: 3,
  [ReplyPreloadMode.ThreePages]: 4,
  [ReplyPreloadMode.FourPages]: 5,
};

export const INFINITE_SCROLL_LOAD_DISTANCE = 240;
export const TOPIC_REPLY_PAGE_SIZE = 106;

export const TOPIC_EXPORT_MAX_CONCURRENT = 4;

export const enum ReplyOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export const SEARCH_SHORTCUT_KEY = '/';

export const enum SearchScope {
  All = 'all',
  Title = 'title',
  Topic = 'topic',
  Reply = 'reply',
}

export const enum SearchSort {
  Relevance = 'relevance',
  Newest = 'newest',
}

export const enum SearchResultType {
  Topic = 'topic',
  Reply = 'reply',
}

export const enum SearchTimePreset {
  All = 'all',
  Day = 'day',
  Week = 'week',
  Month = 'month',
  HalfYear = 'half-year',
  Custom = 'custom',
}

export const enum OptionsKey {
  BlankLink = 'blankLink',
  DarkMode = 'darkMode',
  DarkTheme = 'darkTheme',
  LightTheme = 'lightTheme',
  DblclickToTop = 'dblclickToTop',
  FloatUserInfo = 'floatUserInfo',
  EnhancedMsg = 'enhancedMsg',
  EnhancedSearch = 'enhancedSearch',
  EnhancedTopic = 'enhancedTopic',
  SmApiKey = 'smApiKey',
  CloseDialogOnClickModal = 'closeDialogOnClickModal',
  HideGzkInfo = 'hideGzkInfo',
  ImageHosting = 'imageHosting',
  TopicKeywordBlock = 'topicKeywordBlock',
  NestedReplyDisplay = 'nestedReplyDisplay',
  NestedReplyExpansion = 'nestedReplyExpansion',
  ReplyPreload = 'replyPreload',
  NestedReplyMultipleInsideOne = 'nestedReplyMultipleInsideOne',
  ReverseReplyOrder = 'reverseReplyOrder',
}

export const defaultExtensionOptions: Options = {
  [OptionsKey.BlankLink]: {
    checkedLinkTypes: [],
  },
  [OptionsKey.DarkMode]: {
    mode: DarkMode.System,
  },
  [OptionsKey.DarkTheme]: {
    theme: DarkTheme.Soft,
  },
  [OptionsKey.LightTheme]: {
    theme: LightTheme.Default,
  },
  [OptionsKey.DblclickToTop]: {
    checked: false,
  },
  [OptionsKey.FloatUserInfo]: {
    checked: true,
  },
  [OptionsKey.EnhancedMsg]: {
    bellStyle: BellStyle.BadgeNum,
  },
  [OptionsKey.EnhancedSearch]: {
    checked: true,
  },
  [OptionsKey.EnhancedTopic]: {
    checked: true,
  },
  [OptionsKey.SmApiKey]: {
    apiKey: '',
  },
  [OptionsKey.CloseDialogOnClickModal]: {
    checkedDialogTypes: [],
  },
  [OptionsKey.HideGzkInfo]: {
    checkedGzkInfoTypes: [],
  },
  [OptionsKey.ImageHosting]: {
    platform: ImageHostingPlatform.Gzk,
  },
  [OptionsKey.TopicKeywordBlock]: {
    keywords: '',
  },
  [OptionsKey.NestedReplyDisplay]: {
    display: NestedReplyDisplay.Indent,
  },
  [OptionsKey.NestedReplyExpansion]: {
    expanded: true,
  },
  [OptionsKey.ReplyPreload]: {
    mode: ReplyPreloadMode.TwoPages,
  },
  [OptionsKey.NestedReplyMultipleInsideOne]: {
    checked: true,
  },
  [OptionsKey.ReverseReplyOrder]: {
    checked: false,
  },
};

export const defaultExtensionStorage: StorageSettings = {
  options: defaultExtensionOptions,
  lang: LanguageType.ZH,
  blockedTopicList: [],
  displayTip: {
    refreshGZK: false,
  },
};

export const initialElementPositionAndSize: ElementPositionAndSize = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
};

export const topicLinkRegExp = /^\/t\/(\d+)\/?$/;

/**
 * 必应搜索 URL
 */
export const BING_SEARCH_URL = 'https://cn.bing.com/search';

/**
 * 必应站内搜索前缀
 */
export const BING_SITE_SEARCH_PREFIX = `${BING_SEARCH_URL}?q=site:guozaoke.com/t+`;
