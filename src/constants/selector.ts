import { GZK_URL } from './url';

export const SELECTOR_FORUM_RETRO_STYLE = 'link[rel="stylesheet"][href*="/static/css/theme-retro-"]';

/**
 * 主题链接元素
 */
export const SELECTOR_TOPIC_LINK = `a:is([href^="/t/"], [href^="${GZK_URL}/t/"]):not([href*="?p="], [href*="&p="])`;
export const SELECTOR_POST_BUTTONS = '[data-gzk-post-trigger], a.gzk-node-post-main';
export const SELECTOR_POST_NODE_FILTER = '#gzk-node-sheet-filter';
export const SELECTOR_HIGHLIGHTED_POST_NODE = 'a.gzk-node-sheet__chip.is-highlighted';

export const SELECTOR_TOPIC_ADDONS = '[data-addons-editor]';

/**
 * 增强界面和论坛原生的一起玩应用卡片
 */
export const SELECTOR_APP_CARD = '.gzkp-app-card, .gzk-app-card';

/**
 * 主题详情中的悬赏区块
 */
export const SELECTOR_TOPIC_BOUNTY = ':scope > section#gzk-bounty';

/**
 * 主题详情中带有独立 ID 的原站竞猜和投票区块
 */
export const SELECTOR_TOPIC_GUESS = ':scope > section.gzk-guess[data-guess-id]';
export const SELECTOR_TOPIC_POLL = ':scope > section.gzk-poll[data-poll-id]';

export const SELECTOR_TOPIC_TAG_LINK = ':scope > .gzk-topic-footer > .topic-tags.gzk-topic-tags > a.tag-badge';

/**
 * 回复元数据中的悬赏采纳标记
 */
export const SELECTOR_REPLY_BOUNTY_ACCEPTED = ':scope > .gzk-bounty-accepted';

/**
 * 回复元数据中的论坛原站楼主标识链接
 */
export const SELECTOR_REPLY_ORIGINAL_POSTER_TAG = ':scope > .gzk-op-tag-link';

/**
 * 回复元数据中的早点奖励标记
 */
export const SELECTOR_REPLY_POINTS_BADGE = ':scope > .gzk-reply-zaodian-badge';

/**
 * 回复元数据中用于采纳回复并发放悬赏的原站表单
 */
export const SELECTOR_REPLY_BOUNTY_ACCEPT_FORM = ':scope > form.gzk-accept-bounty[method="post" i]';

/**
 * Topic reply total element
 */
export const SELECTOR_TOPIC_REPLY_TOTAL = '.topic-reply-total';
export const SELECTOR_ENHANCED_REPLY_ITEM = '[data-gzkp-reply-id]';
export const SELECTOR_REPLY_EDIT_BUTTON = '[data-gzkp-reply-edit]';

/**
 * 用户链接元素
 */
export const SELECTOR_USER_LINK = 'a[href^="/u/"]:not([href*="?p="])';

export const SELECTOR_USER_DISPLAY_NAME = 'a.gzk-display-name[href^="/u/"]';
export const SELECTOR_USER_ADMIN_BADGE = ':scope > .gzk-admin-badge';
export const SELECTOR_USER_BUILDER_BADGE = ':scope > a.gzk-medal-icon:has(> img[alt="Builder"])';
export const SELECTOR_USER_PRO_BADGE = ':scope > a.gzk-pro-badge';

/**
 * 旧版用户名链接元素（存在显示名链接时属于重复内容）
 */
export const SELECTOR_USER_LEGACY_ID = 'a.gzk-legacy-id';

/**
 * 用户页中的私信链接元素
 */
export const SELECTOR_PROFILE_DIRECT_MESSAGE_LINK = 'a.gzk-dm-profile-link';

/**
 * 用户信用等级元素
 */
export const SELECTOR_CREDIT_LEVEL = '.gzk-credit-level';

/**
 * 节点链接元素
 */
export const SELECTOR_NODE_LINK = 'a[href^="/node/"]:not([href*="?p="])';
export const SELECTOR_TOPIC_NODE_LINK = '.topic-detail .meta .node a[href^="/node/"]';

/**
 * 顶栏导航条元素
 */
export const SELECTOR_TOP_NAVBAR = '.navbar.top-navbar';

/**
 * 网页主要内容区域容器元素
 */
export const SELECTOR_MAIN_CONTAINER = '.navbar.top-navbar + div.container';

/**
 * 论坛原生 404 页的提示卡片，用于跳过失效主题链接的详情解析
 */
export const SELECTOR_NOT_FOUND_PAGE = 'main#page-404.gzk-404-card';

/**
 * 导航条右侧元素
 */
export const SELECTOR_NAVBAR_RIGHT = '.navbar-right';

/**
 * 论坛原生主题切换入口
 */
export const SELECTOR_THEME_SWITCH = '.gzk-nav-theme';

export const SELECTOR_SHORTCUT_TRIGGER = `${SELECTOR_TOP_NAVBAR} .gzk-nav-shortcuts > .gzk-shortcut-trigger`;
export const SELECTOR_OPEN_SHORTCUT_DIALOG = 'dialog#gzk-shortcut-dialog[open]';
export const SELECTOR_SHORTCUT_ENABLED_CHECKBOX = '#gzk-shortcut-dialog #gzk-shortcut-enabled';

/**
 * 用户头像元素
 */
export const SELECTOR_USER_AVATAR = 'a[href^="/u/"] > img.avatar';

/**
 * 登录用户头像链接元素
 */
export const SELECTOR_LOGIN_USER_LINK = '.navbar-right a[href^="/u/"]';

/**
 * 提及用户链接元素
 */
export const SELECTOR_USER_MENTION_LINK = 'a[href^="/u/"]';

/**
 * 用户资料弹窗触发元素
 */
export const SELECTOR_USER_INFO_TRIGGER = '[data-gzkp-user-info-trigger]';

/**
 * 未读消息提醒元素
 */
export const SELECTOR_MSG_UNREAD_INDICATOR = 'a.notification-indicator.contextually-unread';

/**
 * 搜索表单元素
 */
export const SELECTOR_SEARCH_FORM = 'form.J_search.gzk-header-search';

/**
 * 移动端搜索入口元素
 */
export const SELECTOR_MOBILE_SEARCH_LINK = '.gzk-mobile-search > a[href="/search"]';

/**
 * 非 emoji 图片元素
 */
export const SELECTOR_NOT_EMOJI_IMG = 'img:not([src^="https://face.t.sinajs.cn"],[src^="https://img.whzxc.cn/bd"],[src^="/static/emoji"])';
