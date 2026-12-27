import type { Component, ComputedRef, Ref } from 'vue';
import type { Pinia } from 'pinia';
import type { LoadingInstance } from 'element-plus';
import type Viewer from 'viewerjs';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type {
  BellStyle,
  DarkMode,
  DarkTheme,
  DialogType,
  ExtensionMessageType,
  GzkInfoType,
  ImageHostingPlatform,
  LanguageType,
  LightTheme,
  LinkElementType,
  NestedReplyDisplay,
  OptionalPermissionCapability,
  OptionsKey,
  ReplyOrder,
  ReplyPreloadMode,
  ReplyType,
  SearchResultType,
  SearchScope,
  SearchSort,
  SearchTimePreset,
} from '@/constants';

declare global {
  interface Window {
    /**
     * ElLoading 实例
     */
    __GZK_ElLoading?: LoadingInstance;
  }
}

interface SettingItem {
  name: string;
  description: string;
  key?: OptionsKey;
  component?: Component;
}

export interface ImageViewer extends Viewer {
  index: number;
  length: number;
}

export interface Base64File {
  name: string;
  type: string;
  base64Str: string;
}

export interface ExtensionMessage {
  msgType: ExtensionMessageType;
  permissionCapability?: OptionalPermissionCapability;
  permissionRequestId?: string;
  permissionGranted?: boolean;
  extPagePath?: string;
  imgFile?: Base64File;
  imgUrl?: string;
  apiKey?: string;
  keyword?: string;
  decodedText?: string;
  decodedError?: boolean;
}

export interface DownloadWindowState {
  windowId?: number;
  sourceTabId?: number;
  imgUrl: string;
  downloadImmediately: boolean;
}

export interface UploadWindowState {
  sourceTabId: number;
  requestId: string;
  capability: UploadPermissionCapability;
}

export type UploadPermissionCapability =
  | OptionalPermissionCapability.UploadBiliImage
  | OptionalPermissionCapability.UploadSmmsImage;

export interface OptionsPageTabState {
  tabId: number;
}

export interface Setting {
  category: string;
  list: SettingItem[];
}

export interface SettingProps<T extends OptionsKey> {
  settings: Options[T];
}

export interface Appearance {
  mode: DarkMode;
  darkTheme: DarkTheme;
  lightTheme: LightTheme;
}

export interface Options {
  [OptionsKey.BlankLink]: {
    checkedLinkTypes: LinkElementType[];
  };
  [OptionsKey.DblclickToTop]: CheckedOption;
  [OptionsKey.FloatUserInfo]: CheckedOption;
  [OptionsKey.EnhancedMsg]: {
    bellStyle: BellStyle;
  };
  [OptionsKey.EnhancedSearch]: CheckedOption;
  [OptionsKey.EnhancedTopic]: CheckedOption;
  [OptionsKey.SmApiKey]: {
    apiKey: string;
  };
  [OptionsKey.CloseDialogOnClickModal]: {
    checkedDialogTypes: DialogType[];
  };
  [OptionsKey.HideGzkInfo]: {
    checkedGzkInfoTypes: GzkInfoType[];
  };
  [OptionsKey.ImageHosting]: {
    platform: ImageHostingPlatform;
  };
  [OptionsKey.TopicKeywordBlock]: {
    keywords: string;
  };
  [OptionsKey.DarkMode]: {
    mode: DarkMode;
  };
  [OptionsKey.DarkTheme]: {
    theme: DarkTheme;
  };
  [OptionsKey.LightTheme]: {
    theme: LightTheme;
  };
  [OptionsKey.NestedReplyDisplay]: {
    display: NestedReplyDisplay;
  };
  [OptionsKey.NestedReplyExpansion]: {
    expanded: boolean;
  };
  [OptionsKey.ReplyPreload]: {
    mode: ReplyPreloadMode;
  };
  [OptionsKey.NestedReplyMultipleInsideOne]: CheckedOption;
  [OptionsKey.ReverseReplyOrder]: CheckedOption;
}

export interface CheckedOption {
  checked: boolean;
}

export interface CheckItem<T> {
  value: T;
  label: string;
}

export interface StorageSettings {
  options: Options;
  lang: LanguageType;
  loginUserId?: string;
  blockedTopicList: BlockedTopic[];
  displayTip: {
    refreshGZK: boolean;
  };
}

export type CreateScriptApp = (pinia: Pinia, context: ContentScriptContext) => void;

export interface ScriptAppOptions {
  root: Component;
  pinia: Pinia;
  context: ContentScriptContext;
  containerId: string;
  containerParentNode: Element | null;
  onRemove?: () => void;
}

export interface UserBadges {
  adminTitle?: string;
  proBadge?: MetadataLink;
  builderTitle?: string;
}

export interface UserInfo extends UserBadges {
  uid?: string;
  nickname?: string;
  online?: boolean;
  gender?: string;
  generation?: string;
  signature?: string;
  bio?: string;
  email?: string;
  blog?: MetadataLink;
  directMessageLink?: MetadataLink;
  creditLevel?: MetadataLink;
  avatarUrl?: string;
  memberNo?: string;
  checkInTime?: string;
  topicNumber?: string;
  replyNumber?: string;
  favoriteNumber?: string;
  topicListPublic: boolean;
  replyListPublic: boolean;
  favoriteListPublic: boolean;
  topicListTitle?: string;
  replyListTitle?: string;
  favoriteListTitle?: string;
  creditValue?: string;
  followed?: boolean;
  blocked?: boolean;
}

export interface ElementPositionAndSize {
  left: number | string;
  top: number | string;
  width: number | string;
  height: number | string;
}

export interface Coordinates {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface UserMessage {
  uid?: string;
  displayName?: string;
  userLink?: string;
  avatarUrl?: string;
  noticeKind?: string;
  titleParts: MetadataLink[];
  createdTime?: string;
  topicTitle?: string;
  topicLink?: string;
  replyType?: ReplyType;
  replyContent?: string;
}

export interface UserTopic {
  detail: UserTopicDetail;
  status: UserTopicStatus;
  reply: UserTopicReply;
}

export interface MetadataLink {
  text: string;
  href?: string;
  title?: string;
}

export interface ConfiguredTopicBounty {
  amount: number;
  status?: string;
  deadline?: string;
  acceptedReplyId?: string;
  disputeAction?: string;
}

export type TopicBounty = ConfiguredTopicBounty | { setupHref: string };

export interface GuessEntry {
  position: number;
  amount: number;
  payout: number | null;
}

export interface GuessBet {
  position: number;
  amount: number;
  viewer_id: number;
  request_id: string;
}

export interface TopicGuess {
  topic_id: number;
  server_now?: number | null;
  logged_in?: boolean;
  viewer_id?: number | null;
  balance?: number | null;
  can_bet: boolean;
  question: string;
  state: 'open' | 'pending_settle' | 'disputed' | 'settled' | 'expired' | 'refunded';
  betting_closed: boolean;
  total_pool: number;
  total_bets: number;
  seed_amount: number;
  bettor_count: number;
  min_bet: number;
  max_bet: number;
  closes_at: number;
  closed_at?: number | null;
  settle_deadline?: number | null;
  settle_at?: number | null;
  settled_at?: number | null;
  grace_extended_count: number;
  winning_position?: number | null;
  proposed_by?: number | null;
  proposed_at?: number | null;
  open_disputes: number;
  note?: string | null;
  is_author: boolean;
  is_admin: boolean;
  can_close: boolean;
  can_void: boolean;
  can_extend: boolean;
  can_propose: boolean;
  can_dispute: boolean;
  max_extend_days?: number | null;
  options: {
    topic_id: number;
    position: number;
    label: string;
    percent: number;
    pool_amount: number;
    bettor_count: number;
    est_multiplier?: number | null;
  }[];
  mine?: GuessEntry | null;
  participants?:
    | (GuessEntry & {
        uid: number;
        username: string;
        display_name?: string | null;
      })[]
    | null;
}

export type GuessAction =
  | { action: 'close' | 'void'; body: { confirm: true } }
  | { action: 'extend'; body: { days: number; confirm: true } }
  | { action: 'propose'; body: { position: number; confirm: true } }
  | { action: 'dispute'; body: { reason: string } };

export interface TopicPoll {
  question: string;
  options: { position: number; label: string; votes?: number | null; percent?: number | null }[];
  max_choices: number;
  public: boolean;
  revote: boolean;
  results: string;
  show_results: boolean;
  closes_at: number;
  closed: boolean;
  voters: number;
  mine: number[];
  revision: number;
  can_vote: boolean;
  can_close: boolean;
  server_now: number;
  logged_in: boolean;
  read_only?: boolean;
}

export interface TopicPollVoter {
  uid: number;
  username: string;
  nickname: string;
  avatar: string;
}

export interface TopicPollVoterPage {
  items: TopicPollVoter[];
  next: number | string | null;
}

export interface TopicPollVote {
  choices: number[];
  revision: number;
}

export interface TopicPollVoterQuery {
  option: number;
  after: number | string;
}

export interface UserTopicDetail {
  adminTitle?: string;
  editInfo?: string;
  tags?: { name: string; href: string }[];
  title?: string;
  authorId?: string;
  authorLink?: string;
  avatarUrl?: string;
  meta?: {
    node?: MetadataLink;
    authorName?: string;
    authorProBadge?: MetadataLink;
    authorLevel?: MetadataLink;
    createdTime?: string;
    postedAt?: string;
    lastReplyUser?: MetadataLink;
    lastReplyPrefix?: string;
    lastReplySuffix?: string;
    lastReplyTime?: string;
  };
  content?: string;
  bounty?: TopicBounty;
  guessId?: string;
  pollId?: string;
  favorited?: boolean;
  favoriteNumber?: string;
  liked?: boolean;
  likeNumber?: string;
  clickNumber?: string;
  editable?: boolean;
  deletable?: boolean;
}

export interface UserTopicStatus {
  unbindedPhone: boolean;
  locked: boolean;
}

export interface UserTopicReply {
  total: string;
  list: UserReplyItem[];
}

export interface BountyAcceptance {
  action: string;
  replyId: string;
}

export interface BountyAcceptanceController {
  available: ComputedRef<boolean>;
  busy: ComputedRef<boolean>;
  accept: (reply: UserReplyItem) => Promise<void>;
}

export interface UserReplyItem extends UserBadges {
  uid?: string;
  userId?: string;
  displayName?: string;
  userLink?: string;
  avatarUrl?: string;
  isOriginalPoster?: boolean;
  isAdministrator?: boolean;
  isBountyAccepted?: boolean;
  bountyAcceptance?: BountyAcceptance;
  replyId?: string;
  replyNo?: string;
  replyTime?: string;
  replyIp?: string;
  pointsCount?: string;
  pointsTitle?: string;
  content?: string;
  liked?: boolean;
  likeNumber?: string;
  editable?: boolean;
}

export interface MentionUser {
  uid: number;
  username: string;
  display_name: string;
  avatar?: string;
}

export interface ReplyMentionBinding {
  uid: number;
  reply_id: number;
  start: number;
  end: number;
  label: string;
}

export interface TrackedReplyMention extends Pick<ReplyMentionBinding, 'uid' | 'reply_id' | 'label'> {
  range?: Pick<ReplyMentionBinding, 'start' | 'end'>;
}

export interface MentionRepliesTarget {
  replyId?: string;
  replyNo?: string;
  mention: UserReplyMention;
  referenceElement: HTMLAnchorElement;
}

export interface MentionRepliesController {
  hide: (referenceElement: HTMLAnchorElement) => void;
  show: (event: MouseEvent | FocusEvent, target: MentionRepliesTarget) => void;
}

export interface MentionRepliesResult {
  replies: UserReplyItem[];
  focusReplyNo?: string;
}

export interface ReplyHoverController {
  disabled: Readonly<Ref<boolean>>;
  suppress: () => void;
}

export type UserReplyMention = { uid: string; floor?: string } | { userId: string; replyId?: string };

export interface UserReplyTreeNode {
  reply: UserReplyItem;
  children: UserReplyTreeNode[];
  depth: number;
  parentReplyNo?: string;
}

export interface UserReplyBatch {
  startPage: number;
  endPage: number;
  list: UserReplyItem[];
}

export interface PageLoadContext {
  direction: ReplyOrder;
  signal: AbortSignal;
  isCurrent: () => boolean;
}

export interface PageDataSeed<T> {
  page: number;
  data: T;
}

export type PageLoadRunner = (callback: (context: PageLoadContext) => Promise<void>) => Promise<boolean>;

export interface TreeNode {
  value?: string;
  label?: string;
  children?: TreeNode[];
}

export interface ApiJsonResponse {
  message: string;
  success: 0 | 1;
}

export interface VoteResponse extends ApiJsonResponse {
  voted: boolean;
  count: number;
  changed: boolean;
}

export interface FavoriteResponse extends ApiJsonResponse {
  favorited: boolean;
  count: number;
}

export interface Keybindings {
  [key: string]: ((e: KeyboardEvent) => void) | undefined;
}

export interface GzkImageResponse<T> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface SMApiResponse<T> {
  success: boolean;
  code: number;
  message: string;
  data: T;
}

export interface SMUserProfile {
  username: string;
  role: 'user' | 'VIP';
  group_expire: string;
  email: string;
  email_verified: 0 | 1;
  disk_usage: string;
  disk_usage_raw: number;
  disk_limit: string;
  disk_limit_raw: number;
}

export interface SMUsage {
  api_count_day: number;
  api_count_day_limit: number;
  api_count_month: number;
  api_count_month_limit: number;
  link_count_day: number;
  link_count_day_limit: number;
  link_count_month: number;
  link_count_month_limit: number;
  qrcode_count_day: number;
  qrcode_count_day_limit: number;
  qrcode_count_month: number;
  qrcode_count_month_limit: number;
  file_count: number;
  storage_usage_limit_mb: string;
  storage_usage_mb: string;
  text_count_day: number;
  text_count_day_limit: number;
  text_count_month: number;
  text_count_month_limit: number;
  upload_count_day: number;
  upload_count_day_limit: number;
  upload_count_month: number;
  upload_count_month_limit: number;
}

export interface SMUploadedImg {
  file_id: number;
  width: number;
  height: number;
  filename: string;
  storename: string;
  size: number;
  path: string;
  hash: string;
  url: string;
  delete: string;
  page: string;
}

export interface BiliApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

export interface BiliUserProfile {
  mid: number;
  name: string;
  face: string;
}

export interface BiliUploadedImg {
  location: string;
  image_width: number;
  image_height: number;
  img_size: number;
}

export interface CherryFileUploadStatus {
  done: boolean;
  uploadedCallback?: () => void;
}

export type CherryAnchor = [number, number] | false;

export type TopicAction =
  | {
      type?: 'button';
      label: string;
      iconClass: string;
      handler: () => void;
      loading?: boolean;
      showDivider?: boolean;
    }
  | {
      type: 'share';
      label: string;
      iconClass: string;
      showDivider?: boolean;
    };

export interface TopicMarkdownLabels {
  author: string;
  node: string;
  publishedAt: string;
  statistics: string;
  exportedAt: string;
  content: string;
  replies: string;
  noReplies: string;
  views: string;
  replyCount: string;
  favorites: string;
  thanks: string;
  originalPoster: string;
  administrator: string;
  replyThanks: string;
}

export type TopicAddonMode = 'none' | 'poll' | 'bounty' | 'guess';

export interface TopicBountyDraft {
  amount: number | null;
  days: number;
}

export interface TopicGuessDraft {
  question: string;
  options: string[];
  deadline: string;
  graceDays: number | null;
  minBet: number | null;
  maxBet: number | null;
  seedAmount: number | null;
}

export interface TopicPollDraft {
  enabled: boolean;
  question: string;
  options: string[];
  maxChoices: number;
  public: boolean;
  revote: boolean;
  results: 'always' | 'after_vote' | 'after_close';
  deadline: string;
  revision?: number;
}

export interface TopicPollEditData {
  question: string;
  options: string[];
  max_choices: number;
  public: boolean;
  revote: boolean;
  results: TopicPollDraft['results'];
  closes_at: number;
  revision?: number;
}

export interface TopicEditData {
  title: string;
  content: string;
  poll?: TopicPollDraft;
  allowPoll: boolean;
  pollRequired: boolean;
  pollLocked: boolean;
}

export interface TopicAddons {
  mode?: TopicAddonMode;
  bounty?: TopicBountyDraft;
  guess?: TopicGuessDraft;
  poll?: TopicPollDraft;
}

export interface TopicForm extends TopicAddons {
  node: string;
  title: string;
  content: string;
}

export interface EditHistoryItem extends TopicAddons {
  id: string;
  uid: string;
  topicId?: string;
  replyId?: string;
  node?: string;
  title?: string;
  content?: string;
  createTime: string;
  createTimestamp: number;
  updateTime: string;
  updateTimestamp: number;
}

export interface BlockedTopic {
  id: string;
  title: string;
}

export interface BiliImgHistoryItem {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  size: number;
  date: number;
}

export type ExtConfigOptions = {
  [Key in keyof Options]?: Partial<Options[Key]>;
};

export interface ExtConfig {
  version: number;
  exportedAt: string;
  options: ExtConfigOptions;
  blockedTopicList: BlockedTopic[];
  biliImgHistory: BiliImgHistoryItem[];
}

export interface SearchHistoryItem {
  id: string;
  keyword: string;
  timestamp: number;
}

export interface SearchParams {
  q: string;
  scope?: SearchScope;
  sort?: SearchSort;
  node?: number;
  author?: string;
  since?: string;
  until?: string;
  p?: number;
}

export type SearchDateField = 'since' | 'until';

export interface SearchFilters {
  scope: SearchScope;
  sort: SearchSort;
  node: number;
  author: string;
  since: string;
  until: string;
}

export interface SearchSortOption {
  label: string;
  value: SearchSort;
}

export interface SearchTimeOption {
  label: string;
  value: SearchTimePreset;
}

export interface SearchFiltersController {
  filters: SearchFilters;
  timePreset: Ref<SearchTimePreset>;
  sortOptions: ComputedRef<SearchSortOption[]>;
  timeOptions: ComputedRef<SearchTimeOption[]>;
  activeFilterCount: ComputedRef<number>;
  getFilterKey: () => string;
  getSearchParams: (keyword: string, page?: number) => SearchParams;
  validateDateRange: () => boolean;
  resetFilterValues: () => void;
  applyTimePreset: (preset: SearchTimePreset) => void;
  updateDateRange: (field: SearchDateField, value: unknown) => boolean;
  disabledStartDate: (date: Date) => boolean;
  disabledEndDate: (date: Date) => boolean;
}

export interface SearchTopicItem {
  title?: string;
  link?: string;
  topicId?: string;
  replyId?: string;
  nodeName?: string;
  nodeLink?: string;
  authorId?: string;
  authorLink?: string;
  createdTime?: string;
  matchType: SearchResultType;
  excerpt?: string;
}

export interface SearchNodeOption {
  value: number;
  label: string;
}

export interface SearchTopicResult {
  query: string;
  page: number;
  elapsedMilliseconds?: number;
  emptyMessage?: string;
  notice?: string;
  previousPage?: number;
  nextPage?: number;
  list: SearchTopicItem[];
}

export interface AppCardLink {
  slug: string;
  run: boolean;
}

export interface AppCardData {
  slug: string;
  name: string;
  description: string;
  icon: string;
}
