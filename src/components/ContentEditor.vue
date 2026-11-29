<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue';
import Cherry from 'cherry-markdown/dist/cherry-markdown.core';
import { ElLoading, ElMessage, ElMessageBox } from 'element-plus';
import { browser } from 'wxt/browser';

import { useStorageStore } from '@/stores/storage';
import { t } from '@/i18n';
import {
  checkGzkImageBinding,
  GZK_IMG_MAX_NUM,
  GZK_IMG_MAX_SIZE,
  GzkImageUploadError,
  uploadGzkImage,
} from '@/api/gzk-img';
import { IMG_MAX_NUM, IMG_MAX_SIZE } from '@/api/sm-img';
import { checkMacOS, fileToBase64 } from '@/utils';
import { mountAppCards } from '@/utils/app-card';
import { mountBilibiliPlayers } from '@/utils/bilibili-player';
import { autoImageHook, CherryHookName, emojiHook } from '@/utils/cherry-hook';
import type { EditHistoryType } from '@/utils/edit-history';
import { findTrailingEmojiStart } from '@/utils/emoji';
import { getUploadCapability } from '@/utils/permissions';
import { resolveMentionBindings } from '@/utils/reply-mention-binding';
import { ensurePermission } from '@/utils/upload-permission';
import {
  ExtensionMessageType,
  GZK_IMAGE_HOST_SETTINGS_URL,
  ImageHostingPlatform,
  LOADING_BACKGROUND_DARK,
  OptionsKey,
  OptionsRouteNames,
  OptionsRoutePaths,
} from '@/constants';
import {
  SHORTCUT_BACKSPACE,
  SHORTCUT_SHOW_EDITOR_HELP,
  SHORTCUT_SHOW_EDITOR_HISTORY,
  SHORTCUT_SHOW_EMOJI_PICKER,
  SHORTCUT_SHOW_MENTION_PICKER,
  SHORTCUT_SHOW_WEIBO_EMOJI_PICKER,
  SHORTCUT_SUBMIT_CONTENT,
  SHORTCUT_TOGGLE_FULLSCREEN,
  SHORTCUT_TOGGLE_PREVIEW,
} from '@/constants/shortcut';

import EditorHelp from './EditorHelp.vue';
import EditorHistory from './EditorHistory.vue';

import type { CherryFileUploadHandler, CherryLifecycle } from 'cherry-markdown/types/cherry';
import type {
  CherryAnchor,
  CherryFileUploadStatus,
  Coordinates,
  EditHistoryItem,
  ExtensionMessage,
  Keybindings,
  ReplyMentionBinding,
} from '@/types';

import 'cherry-markdown/dist/cherry-markdown.css';

interface Props {
  modelValue: string;
  placeholder?: string;
  mentionable: boolean;
  editorHistoryType: EditHistoryType;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
  blur: [];
  change: [];
  importHistory: [data: EditHistoryItem];
  submitContent: [];
  showEmojiPicker: [];
  showWeiboEmojiPicker: [coords: Coordinates];
  showMentionPicker: [coords: Coordinates];
  toggleFullscreen: [];
}>();

const placeholderText = document.createTextNode('');

watchEffect(() => {
  placeholderText.data = props.placeholder ?? '';
});

let cherryEditor: Cherry | null = null;
let cmEditor: CodeMirror.Editor | null = null;
let previewObserver: MutationObserver | undefined;
let isEditorFirstRender = true;
let mentionMarkers: {
  marker: CodeMirror.TextMarker<CodeMirror.MarkerRange>;
  uid: number;
  replyId: number;
  label: string;
}[] = [];

const isEditorFocused = ref(false);
const mdEditorEl = ref<HTMLDivElement | undefined>(undefined);

const editorTheme = computed(() => {
  return 'github';
});

watch(editorTheme, () => {
  cherryEditor?.setTheme(editorTheme.value);
  updateToolbarTheme();
});

onMounted(() => {
  initCherryMarkdown();

  const preview = mdEditorEl.value?.querySelector<HTMLElement>('.cherry-previewer');

  if (!preview) {
    return;
  }

  mountBilibiliPlayers(preview);
  mountAppCards(preview);

  previewObserver = new MutationObserver(() => {
    mountBilibiliPlayers(preview);
    mountAppCards(preview);
  });

  previewObserver.observe(preview, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href'],
  });
});

onBeforeUnmount(() => {
  previewObserver?.disconnect();
});

const initCherryMarkdown = () => {
  cherryEditor = new Cherry({
    el: mdEditorEl.value,
    value: props.modelValue,
    fileUpload: handleImgFileUpload,
    editor: {
      codemirror: {
        placeholder: placeholderText,
      },
    },
    toolbars: {
      toolbar: [
        'bold',
        'italic',
        'strikethrough',
        'header',
        'quote',
        '|',
        'ol',
        'ul',
        'checklist',
        'table',
        'hr',
        '|',
        'image',
        'link',
        'code',
        'history',
        'help',
      ],
      toolbarRight: ['dialogFullscreen', 'togglePreview'],
      bubble: ['bold', 'italic', 'strikethrough', 'quote'],
      float: false,
      sidebar: false,
      theme: 'light',
      customMenu: {
        history: Cherry.createMenuHook(t('enhancedTopic.editorHistory'), {
          iconName: 'insertSeq',
          onClick: () => openEditorHistory(),
        }),
        help: Cherry.createMenuHook(t('enhancedTopic.editorHelp'), {
          iconName: 'question',
          onClick: () => openEditorHelp(),
        }),
        dialogFullscreen: Cherry.createMenuHook(t('enhancedTopic.dialogFullscreen'), {
          iconName: 'dialog-fullscreen',
          onClick: () => toggleEditorFullscreen(),
        }),
      },
    },
    callback: {
      afterChange: handleContentChange,
      afterInit: () => {},
      beforeImageMounted: (srcProp, src) => ({ srcProp, src }),
      onClickPreview: () => {},
      onCopyCode: () => false,
      changeString2Pinyin: () => '',
    },
    engine: {
      syntax: {
        link: {
          target: '_blank',
        },
        autoLink: {
          target: '_blank',
          enableShortLink: false,
        },
        header: {
          anchorStyle: 'none',
        },
        codeBlock: {
          copyCode: false,
          editCode: false,
          changeLang: false,
        },
        mathBlock: false,
        inlineMath: false,
        toc: false,
        detail: false,
        panel: false,
        bgColor: false,
        fontColor: false,
        fontSize: false,
        sub: false,
        sup: false,
        ruby: false,
        underline: false,
        suggester: false,
      },
      customSyntax: {
        [CherryHookName.Emoji]: {
          syntaxClass: emojiHook,
          force: true,
        },
        [CherryHookName.AutoImage]: {
          syntaxClass: autoImageHook,
          before: 'autoLink',
        },
      },
    },
  });

  cherryEditor.setTheme(editorTheme.value);
  cmEditor = cherryEditor.editor.editor;

  cmEditor.on('keydown', (editor, e) => {
    const shortcut = generateShortcut(e);
    keybindings[shortcut]?.(e);
  });

  cmEditor.on('focus', () => {
    isEditorFocused.value = true;
  });

  cmEditor.on('blur', () => {
    isEditorFocused.value = false;
    emit('blur');
  });
};

const updateToolbarTheme = () => {
  if (cherryEditor?.wrapperDom) {
    cherryEditor.wrapperDom.dataset.toolbarTheme = editorTheme.value;
  }
};

const isMacOS = checkMacOS();

const generateShortcut = (e: KeyboardEvent) => {
  const ctrlStr = e.ctrlKey ? 'ctrl+' : '';
  const metaStr = e.metaKey && isMacOS ? 'ctrl+' : '';
  const shiftStr = e.shiftKey ? 'shift+' : '';
  const keyStr = e.key && e.key.toLowerCase() !== 'shift' ? e.key.toLowerCase() : '';
  return ctrlStr + metaStr + shiftStr + keyStr;
};

const editorHistory = ref<InstanceType<typeof EditorHistory> | null>(null);

const openEditorHistory = (e?: KeyboardEvent) => {
  // 内容输入时对历史记录的存储操作进行了防抖处理，为了保持打开历史记录时查询的内容和输入的一致，故延时打开
  setTimeout(() => {
    editorHistory.value?.openDialog();
  }, 200);

  e?.preventDefault();
};

const editorHelp = ref<InstanceType<typeof EditorHelp> | null>(null);

const openEditorHelp = (e?: KeyboardEvent) => {
  editorHelp.value?.openDialog();
  e?.preventDefault();
};

const toggleEditorFullscreen = (e?: KeyboardEvent) => {
  emit('toggleFullscreen');
  e?.preventDefault();
};

const findTrailingMentionStart = (beforeCursor: string, afterCursor: string | undefined) => {
  if (afterCursor && !/\s/.test(afterCursor)) {
    return;
  }

  const match = beforeCursor.match(/(?:^|[\s(（\[【「『])@([a-zA-Z0-9\p{Script=Han}][\w\p{Script=Han}]*)$/u);
  const nickname = match?.[1];

  if (!nickname || (/^\w+$/.test(nickname) && nickname.length < 3)) {
    return;
  }

  const nicknameLength = nickname.replace(/\p{Script=Han}/gu, 'aa').length;

  if (nicknameLength <= 24) {
    return beforeCursor.length - nickname.length - 1;
  }
};

const keybindings: Keybindings = {
  [SHORTCUT_SHOW_EDITOR_HISTORY]: openEditorHistory,
  [SHORTCUT_SHOW_EDITOR_HELP]: openEditorHelp,
  [SHORTCUT_SHOW_EMOJI_PICKER]: (e: KeyboardEvent) => {
    emit('showEmojiPicker');
    e.preventDefault();
  },
  [SHORTCUT_SHOW_WEIBO_EMOJI_PICKER]: () => {
    setTimeout(() => {
      emit('showWeiboEmojiPicker', cmEditor?.cursorCoords(false, 'window') as Coordinates);
    }, 50);
  },
  [SHORTCUT_SHOW_MENTION_PICKER]: () => {
    if (!props.mentionable) {
      return;
    }

    setTimeout(() => {
      emit('showMentionPicker', cmEditor?.cursorCoords(false, 'window') as Coordinates);
    }, 50);
  },
  [SHORTCUT_BACKSPACE]: (e: KeyboardEvent) => {
    const editor = cmEditor;

    if (!editor || e.isComposing || editor.somethingSelected() || editor.listSelections().length > 1) {
      return;
    }

    const cursor = editor.getCursor();
    const { line, ch } = cursor;
    const markersAtCursor = editor.findMarksAt(cursor);
    const mention = mentionMarkers.find(({ marker }) => {
      return markersAtCursor.includes(marker);
    });

    if (mention) {
      const range = mention.marker.find();

      if (range?.to.line === line && range.to.ch === ch && editor.getRange(range.from, range.to) === mention.label) {
        editor.replaceRange('', range.from, cursor);
        e.preventDefault();
      }

      return;
    }

    const lineContent = editor.getLine(line);
    const beforeCursor = lineContent.slice(0, ch);
    const startCh = findTrailingEmojiStart(beforeCursor) ?? findTrailingMentionStart(beforeCursor, lineContent[ch]);

    if (startCh === undefined) {
      return;
    }

    const start: CodeMirror.Position = {
      line,
      ch: startCh,
    };
    const markersInRange = editor.findMarks(start, cursor);
    const overlapsMention = mentionMarkers.some(({ marker }) => {
      return markersInRange.includes(marker);
    });

    if (overlapsMention) {
      return;
    }

    editor.replaceRange('', start, cursor);
    e.preventDefault();
  },
  [SHORTCUT_TOGGLE_PREVIEW]: () => {
    cherryEditor?.toolbar.menus.hooks.togglePreview.onClick();
  },
  [SHORTCUT_TOGGLE_FULLSCREEN]: toggleEditorFullscreen,
  [SHORTCUT_SUBMIT_CONTENT]: (e: KeyboardEvent) => {
    emit('submitContent');
    e.preventDefault();
  },
};

const imgFileUploadStatusMap: Map<File, CherryFileUploadStatus> = new Map();
let gzkUploadBatch: { bindingCheck: Promise<void>; queue: AbortController } | undefined;

const handleImgUploadError = (error: unknown) => {
  if (error instanceof GzkImageUploadError && error.isBindingError) {
    shouldOpenGzkBindingConfirm = true;
    return;
  }

  const message = error instanceof Error ? error.message : '';

  if (isBiliImgHosting && message.includes('账号未登录')) {
    shouldOpenBiliLoginConfirm = true;
    return;
  }

  if (imgHostingPlatform === ImageHostingPlatform.Smms && message.includes('401 Unauthorized')) {
    shouldOpenSmmsAuthConfirm = true;
    return;
  }

  ElMessage.error({
    message: t('enhancedTopic.uploadFailed'),
    grouping: true,
  });

  console.error(error);
};

const handleImgFileUpload: CherryFileUploadHandler = async (file, callback) => {
  const errMsg = validateImgFile(file);

  if (errMsg) {
    ElMessage.error({
      message: errMsg,
      grouping: true,
    });

    return;
  }

  let apiKey: string | undefined;

  if (!isGzkImgHosting) {
    if (!(await ensureUploadPermission())) {
      return;
    }

    apiKey = await getApiKey();

    if (!apiKey) {
      return;
    }
  }

  const capacityError = validateImgUploadCapacity();

  if (capacityError) {
    ElMessage.error({
      message: capacityError,
      grouping: true,
    });

    return;
  }

  imgFileUploadStatusMap.set(file, { done: false });

  const loading = ElLoading.service({
    text: t('enhancedTopic.uploading'),
    background: LOADING_BACKGROUND_DARK,
  });

  try {
    let imgUrl: string;

    if (isGzkImgHosting) {
      gzkUploadBatch ??= {
        bindingCheck: checkGzkImageBinding(),
        queue: new AbortController(),
      };

      await gzkUploadBatch.bindingCheck;

      imgUrl = await uploadGzkImage(file, gzkUploadBatch.queue);
    } else {
      const msg: ExtensionMessage = {
        msgType: uploadImgMsgType,
        imgFile: {
          name: file.name,
          type: file.type,
          base64Str: await fileToBase64(file),
        },
        apiKey,
      };

      imgUrl = await browser.runtime.sendMessage(msg);
    }

    const uploadStatus = imgFileUploadStatusMap.get(file) as CherryFileUploadStatus;
    uploadStatus.uploadedCallback = () => {
      callback(imgUrl);
    };
  } catch (error) {
    handleImgUploadError(error);
  } finally {
    const uploadStatus = imgFileUploadStatusMap.get(file) as CherryFileUploadStatus;
    uploadStatus.done = true;

    const uploadedFileNum = [...imgFileUploadStatusMap.values()].filter((item) => item.done).length;

    if (uploadedFileNum === imgFileUploadStatusMap.size) {
      imgFileUploadStatusMap.forEach((item) => item.uploadedCallback?.());
      imgFileUploadStatusMap.clear();
      gzkUploadBatch = undefined;

      if (isBiliImgHosting) {
        const msg: ExtensionMessage = {
          msgType: ExtensionMessageType.CloseBiliImgTab,
        };

        await browser.runtime.sendMessage(msg);
      }

      loading.close();

      if (shouldOpenGzkBindingConfirm) {
        shouldOpenGzkBindingConfirm = false;

        try {
          await ElMessageBox.confirm(t('enhancedTopic.cannotUploadByGzkBinding'), t('common.warning'), {
            type: 'warning',
            autofocus: false,
            closeOnClickModal: false,
          });

          window.open(GZK_IMAGE_HOST_SETTINGS_URL, '_blank', 'noopener');
        } catch {
          ElMessage(t('common.canceled'));
        }
      } else if (shouldOpenBiliLoginConfirm) {
        shouldOpenBiliLoginConfirm = false;

        try {
          await ElMessageBox.confirm(t('enhancedTopic.cannotUploadByBiliLogout'), t('common.warning'), {
            type: 'warning',
            autofocus: false,
            closeOnClickModal: false,
          });

          window.open('https://passport.bilibili.com/login');
        } catch {
          ElMessage(t('common.canceled'));
        }
      } else if (shouldOpenSmmsAuthConfirm) {
        shouldOpenSmmsAuthConfirm = false;

        try {
          await ElMessageBox.confirm(t('enhancedTopic.cannotUploadBySmmsUnauthorized'), t('common.warning'), {
            type: 'warning',
            autofocus: false,
            closeOnClickModal: false,
          });

          const msg: ExtensionMessage = {
            msgType: ExtensionMessageType.OpenOptionsPage,
            extPagePath: OptionsRoutePaths[OptionsRouteNames.ImageHosting],
          };

          browser.runtime.sendMessage(msg);
        } catch {
          ElMessage(t('common.canceled'));
        }
      }
    }
  }
};

const storage = useStorageStore();
const imgHostingPlatform = storage.options?.[OptionsKey.ImageHosting].platform ?? ImageHostingPlatform.Gzk;
const isGzkImgHosting = imgHostingPlatform === ImageHostingPlatform.Gzk;
const isBiliImgHosting = imgHostingPlatform === ImageHostingPlatform.Bili;
const uploadImgMsgType = isBiliImgHosting ? ExtensionMessageType.UploadBiliImg : ExtensionMessageType.UploadImg;
let shouldOpenBiliLoginConfirm = false;
let shouldOpenGzkBindingConfirm = false;
let shouldOpenSmmsAuthConfirm = false;
let isApiKeyConfirmShown = false;
const ensureUploadPermission = async (): Promise<boolean> => {
  try {
    const capability = getUploadCapability(imgHostingPlatform);
    return await ensurePermission(capability);
  } catch (error) {
    console.error(error);
    ElMessage.error(t('basicSetting.imageHosting.permissionRequestFailed'));
    return false;
  }
};

const getApiKey = async (): Promise<string | undefined> => {
  // BiliBili 图床不需要 api key，此处使用固定值避免校验不通过
  if (isBiliImgHosting) {
    return 'bili';
  }

  const apiKey = storage.options?.[OptionsKey.SmApiKey].apiKey;

  if (apiKey || isApiKeyConfirmShown) {
    return apiKey;
  }

  try {
    isApiKeyConfirmShown = true;

    await ElMessageBox.confirm(t('enhancedTopic.cannotUploadByEmptyApiKey'), t('common.warning'), {
      type: 'warning',
      autofocus: false,
      closeOnClickModal: false,
    });

    const msg: ExtensionMessage = {
      msgType: ExtensionMessageType.OpenOptionsPage,
      extPagePath: OptionsRoutePaths[OptionsRouteNames.ImageHosting],
    };

    browser.runtime.sendMessage(msg);
  } catch {
    ElMessage(t('common.canceled'));
  } finally {
    isApiKeyConfirmShown = false;
  }

  return apiKey;
};

const validateImgFile = (file: File): string => {
  const isImgFile = /image/i.test(file.type);

  if (!isImgFile) {
    return t('enhancedTopic.uploadImgOnly');
  }

  if (isBiliImgHosting) {
    return '';
  }

  const imgFileSize = file.size / 1024 / 1024;
  const maxSize = isGzkImgHosting ? GZK_IMG_MAX_SIZE : IMG_MAX_SIZE;

  if (imgFileSize > maxSize) {
    return t('enhancedTopic.uploadImgMaxSize', { size: maxSize });
  }

  return validateImgUploadCapacity();
};

const validateImgUploadCapacity = (): string => {
  const maxNum = isGzkImgHosting ? GZK_IMG_MAX_NUM : IMG_MAX_NUM;

  if (!isBiliImgHosting && imgFileUploadStatusMap.size >= maxNum) {
    return t('enhancedTopic.uploadImgMaxNum', { num: maxNum });
  }

  return '';
};

const stopForumFileEvent = (event: ClipboardEvent | DragEvent) => {
  const data = event instanceof ClipboardEvent ? event.clipboardData : event.dataTransfer;

  if (event.target instanceof HTMLTextAreaElement && data?.files.length) {
    event.stopPropagation();
  }
};

const handleContentChange: CherryLifecycle = (text) => {
  emit('update:modelValue', text);

  if (isEditorFirstRender) {
    isEditorFirstRender = false;
    return;
  }

  emit('change');
};

const focusEditor = () => {
  setTimeout(() => {
    cmEditor?.focus();
  });
};

const focusEndOfEditor = () => {
  cmEditor?.focus();
  cmEditor?.setCursor(cmEditor.lastLine(), 99999);
};

const refreshEditor = () => {
  setTimeout(() => {
    cmEditor?.refresh();
  });
};

const setEditorLayout = (editorPercentage: string, previewerPercentage: string) => {
  cherryEditor?.previewer.setRealLayout(editorPercentage, previewerPercentage);
};

const scrollToCursor = () => {
  setTimeout(() => {
    if (!cmEditor) {
      return;
    }

    const cursor = cmEditor.getCursor();
    const insertAnchor: CherryAnchor = [cursor.line, 99999];
    cherryEditor?.insertValue('', false, insertAnchor, false);
    cmEditor.setCursor(cursor);
  });
};

/**
 * 重置滚动条位置
 * - 导入或编辑内容时，若上次编辑的滚动条位置有过变化（比如位于中间），则这次打开时仍然在该位置，但实际上滚动条应该位于顶部
 */
const resetScrollbarPosition = () => {
  const verticalScrollbarEle = cmEditor?.getWrapperElement().querySelector('.CodeMirror-vscrollbar');

  if (verticalScrollbarEle) {
    verticalScrollbarEle.scrollTop = 0;
  }
};

const setValue = (content: string) => {
  for (const { marker } of mentionMarkers) {
    marker.clear();
  }

  mentionMarkers = [];
  cherryEditor?.setValue(content);
  resetScrollbarPosition();
};

const insertValue = (content: string) => {
  cherryEditor?.insertValue(content);
};

const insertMention = (
  label: string,
  { uid, replyId = 0, append = false }: { uid: number; replyId?: number; append?: boolean },
) => {
  const editor = cmEditor;

  if (!editor) {
    return;
  }

  const draft = editor.getValue();
  let start = editor.indexFromPos(editor.getCursor('from'));
  let end = editor.indexFromPos(editor.getCursor('to'));
  let prefix = '';

  if (append) {
    start = draft.length;
    end = start;
    prefix = draft && !draft.endsWith('\n') ? '\n' : '';
  } else if (draft[start - 1] === '@') {
    start--;
  }

  const labelStart = start + prefix.length;
  const labelEnd = labelStart + label.length;

  editor.replaceRange(prefix + label + ' ', editor.posFromIndex(start), editor.posFromIndex(end));

  if (Number.isSafeInteger(uid) && uid > 0) {
    const marker = editor.markText(editor.posFromIndex(labelStart), editor.posFromIndex(labelEnd));
    mentionMarkers.push({ marker, uid, replyId, label });
  }

  editor.setCursor(editor.posFromIndex(labelEnd + 1));
  focusEditor();
};

const getMentionBindings = (draft: string): ReplyMentionBinding[] => {
  const editor = cmEditor;

  if (!editor) {
    return [];
  }

  const mentions = mentionMarkers.map(({ marker, uid, replyId, label }) => {
    const range = marker.find();

    if (!range) {
      return { uid, reply_id: replyId, label };
    }

    const offsets = {
      start: editor.indexFromPos(range.from),
      end: editor.indexFromPos(range.to),
    };
    return { uid, reply_id: replyId, label, range: offsets };
  });

  return resolveMentionBindings(draft, mentions);
};

const hideAllSubMenu = () => {
  cherryEditor?.toolbar.hideAllSubMenu();
};

const makeHtml = (md?: string) => {
  if (!md || !cherryEditor) {
    return '';
  }

  return cherryEditor.engine.makeHtml(md);
};

defineExpose({
  focusEditor,
  focusEndOfEditor,
  refreshEditor,
  setEditorLayout,
  scrollToCursor,
  setValue,
  getValue: () => {
    return cmEditor?.getValue();
  },
  insertValue,
  insertMention,
  getMentionBindings,
  hideAllSubMenu,
});
</script>

<template>
  <div
    ref="mdEditorEl"
    :class="['content-editor-container', { 'is-focus': isEditorFocused }]"
    @paste="stopForumFileEvent"
    @drop="stopForumFileEvent"
  ></div>
  <EditorHistory
    ref="editorHistory"
    :editor-history-type="editorHistoryType"
    :markdown-theme="editorTheme"
    :render-markdown="makeHtml"
    @import-history="$emit('importHistory', $event)"
  />
  <EditorHelp ref="editorHelp" />
</template>

<style lang="scss">
.cherry-markdown {
  a[target='_blank']::after {
    display: none;
  }

  blockquote {
    font-size: inherit;
  }

  &.theme__dark {
    border-left-color: var(--el-border-color-darker);

    .cherry-highlight-line {
      background-color: rgb(255 255 255 / 5%);
    }
  }
}
</style>

<style lang="scss" scoped>
.content-editor-container {
  width: 100%;

  :deep(.cherry) {
    display: flex;
    font-family: inherit;
    background-color: var(--el-border-color);
    border: 1px solid var(--el-border-color);
    border-radius: var(--el-border-radius-base);
    box-shadow: none;

    .cherry-toolbar {
      height: 40px;
      padding: 0 6px;
      border-bottom: 1px solid var(--el-border-color);
      border-top-left-radius: var(--el-border-radius-base);
      border-top-right-radius: var(--el-border-radius-base);
      box-shadow: none;

      .toolbar-left,
      .toolbar-right {
        height: 100%;
      }

      .cherry-toolbar-button {
        box-sizing: border-box;
        display: flex;
        flex: 0 0 32px;
        align-items: center;
        justify-content: center;
        float: none;
        width: 32px;
        height: 32px;
        padding: 0;
        line-height: 1;
        color: var(--el-text-color-regular);

        .ch-icon {
          font-size: var(--el-font-size-extra-small);
          line-height: 1;
          color: inherit;
        }

        &.cherry-toolbar-split {
          flex: 0 0 1px;
          width: 1px;
          height: 16px;
          margin: 0 4px;
          border: none;
          border-left: 1px solid var(--el-border-color);
        }
      }
    }

    .cherry-editor {
      border-bottom-left-radius: var(--el-border-radius-base);

      /* stylelint-disable-next-line selector-class-pattern */
      .CodeMirror {
        font-family: inherit;
        font-size: var(--el-font-size-base);
        line-height: 1.5;
      }

      /* stylelint-disable-next-line selector-class-pattern */
      .CodeMirror-lines {
        padding: 10px;
      }

      /* stylelint-disable-next-line selector-class-pattern */
      .CodeMirror-placeholder {
        color: var(--el-text-color-placeholder);
      }
    }

    .cherry-previewer {
      padding: 11px 14px 10px;
      font-family: inherit;
      font-size: var(--el-font-size-base);
      border-bottom-right-radius: var(--el-border-radius-base);

      img {
        max-width: 100%;
        pointer-events: none;
      }
    }

    &:not(.cherry--no-toolbar) {
      .cherry-editor,
      .cherry-previewer {
        min-height: calc(100% - 40px);
        max-height: calc(100% - 40px);
      }
    }

    &:has(.cherry-previewer--hidden) .cherry-editor {
      border-bottom-right-radius: var(--el-border-radius-base);
    }

    span.cherry-dropdown-item[title='五级标题'] {
      display: none;
    }

    &[data-toolbar-theme='dark'] .cherry-insert-table-menu-item.active {
      background-color: rgb(255 255 255 / 50%);
    }
  }

  &:hover :deep(.cherry) {
    background-color: var(--el-border-color-hover);
    border-color: var(--el-border-color-hover);
  }

  &.is-focus :deep(.cherry) {
    background-color: var(--el-color-primary);
    border-color: var(--el-color-primary);
  }
}
</style>
