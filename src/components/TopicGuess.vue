<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, toRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useResizeObserver } from '@vueuse/core';
import { ElMessage, ElMessageBox } from 'element-plus';

import { useGuessBet } from '@/composables/guess-bet';
import { API_TOPIC, API_USER } from '@/api';
import { AddonRejectedError } from '@/api/topic-addon';
import { requestGuess } from '@/api/topic-guess';
import {
  DEFAULT_GUESS_GRACE_DAYS,
  formatPollDeadline,
  GUESS_GRACE_PRESETS,
  MAX_GUESS_GRACE_DAYS,
  MIN_GUESS_GRACE_DAYS,
} from '@/utils/topic-poll-editor';
import { UPDATE_SCROLLBAR_INJECTION_KEY } from '@/constants/inject-key';

import type { GuessAction, TopicGuess } from '@/types';

interface Props {
  guessId: string;
  topicId?: string;
  isTopicRefreshing?: boolean;
}

const props = defineProps<Props>();
const { t } = useI18n();
const card = ref<HTMLElement | null>(null);
const heading = useId();
const updateScrollbar = inject(UPDATE_SCROLLBAR_INJECTION_KEY);
const controller = new AbortController();
const guess = ref<TopicGuess>();
const busy = ref(false);
const {
  choice,
  amount,
  available,
  minimum,
  maximum,
  presets: betPresets,
  pending,
  message: betMessage,
  blocked,
  needsReview,
  clearPending,
  submitBet,
} = useGuessBet({
  guessId: toRef(props, 'guessId'),
  guess,
  busy,
  signal: controller.signal,
});
const error = ref('');
const position = ref<number>();
const days = ref<number | undefined>(DEFAULT_GUESS_GRACE_DAYS);
const MAX_REASON_LENGTH = 1000;
const reason = ref('');
const disputeReason = computed(() => {
  return reason.value.length <= MAX_REASON_LENGTH ? reason.value.trim() : '';
});

const loginHref = computed(() => {
  const path = API_TOPIC + (props.topicId || props.guessId);

  return `/login?next=${encodeURIComponent(path)}`;
});

let timer: number | undefined;
let refreshQueued = false;
let retries = 0;

const maxDays = computed(() => {
  return guess.value?.max_extend_days || MAX_GUESS_GRACE_DAYS;
});

const presets = computed(() => {
  return GUESS_GRACE_PRESETS.filter((count) => {
    return count <= maxDays.value;
  });
});

const validDays = (count?: number): count is number => {
  return (
    typeof count === 'number' && Number.isInteger(count) && count >= MIN_GUESS_GRACE_DAYS && count <= maxDays.value
  );
};

const status = computed(() => {
  const data = guess.value;

  if (!data) {
    return '';
  }

  if (data.state === 'open' && data.betting_closed) {
    return t('enhancedTopic.guess.closed');
  }

  if (data.state === 'pending_settle') {
    return t('enhancedTopic.guess.pending');
  }

  return t(`enhancedTopic.guess.${data.state}`);
});

const optionLabel = (position?: number | null) => {
  const option = guess.value?.options.find((item) => {
    return item.position === position;
  });

  return option?.label ?? '—';
};

const time = (seconds?: number | null) => {
  if (!seconds) {
    return '—';
  }

  return formatPollDeadline(seconds * 1000).replace('T', ' ');
};

const tone = computed(() => {
  const data = guess.value;

  if (!data || data.state === 'expired' || data.state === 'refunded') {
    return 'info';
  }

  if (data.state === 'settled') {
    return 'success';
  }

  if (data.state === 'disputed') {
    return 'danger';
  }

  return data.betting_closed || data.state === 'pending_settle' ? 'warning' : 'primary';
});

const RECORD_LIMIT = 10;
const showAllRecords = ref(false);
const settled = computed(() => {
  return guess.value?.state === 'settled';
});

const visibleRecords = computed(() => {
  const records = guess.value?.participants ?? [];
  const visible = showAllRecords.value ? records : records.slice(0, RECORD_LIMIT);

  return visible.map((item) => {
    return {
      ...item,
      name: item.display_name || item.username || String(item.uid),
      choice: optionLabel(item.position),
    };
  });
});

const personalTone = computed(() => {
  const data = guess.value;

  if (data?.state === 'settled') {
    return data.mine?.payout ? 'success' : 'info';
  }

  return data?.state === 'expired' || data?.state === 'refunded' ? 'info' : 'primary';
});

const personalResult = computed(() => {
  const data = guess.value;

  if (!data?.mine) {
    return '';
  }

  if (data.state === 'expired' || data.state === 'refunded') {
    return t('enhancedTopic.guess.stakeRefund');
  }

  if (data.state !== 'settled') {
    return '';
  }

  const { payout, amount } = data.mine;

  if (!payout) {
    return t('enhancedTopic.guess.missed');
  }

  const net = payout - amount;

  return t('enhancedTopic.guess.payout', {
    amount: payout,
    net: net >= 0 ? `+${net}` : net,
  });
});

const notice = computed(() => {
  const data = guess.value;

  if (!data) {
    return '';
  }

  const result = optionLabel(data.winning_position);

  switch (data.state) {
    case 'pending_settle':
      return t('enhancedTopic.guess.announcement', {
        result,
        time: time(data.settle_at),
      });
    case 'disputed':
      return t('enhancedTopic.guess.review', { result });
    case 'settled':
      return t('enhancedTopic.guess.result', { result });
    case 'expired':
    case 'refunded':
      return data.note ? '' : t('enhancedTopic.guess.returned');
    default:
      return '';
  }
});

const sync = async (change?: GuessAction) => {
  if (busy.value || controller.signal.aborted) {
    return;
  }

  busy.value = true;
  error.value = '';

  try {
    const data = await requestGuess(props.guessId, controller.signal, change);

    if (controller.signal.aborted) {
      return;
    }

    guess.value = data;

    if (change?.action === 'dispute') {
      reason.value = '';
    }
  } catch (cause) {
    if (controller.signal.aborted) {
      return;
    }

    if (change && cause instanceof AddonRejectedError) {
      ElMessage.error(cause.message);
      return;
    }

    const message = cause instanceof Error ? cause.message : t('enhancedTopic.guess.requestFailed');
    error.value = change ? t('enhancedTopic.guess.verify', { message }) : message;

    if (!change && timer === undefined) {
      scheduleRetry();
    }
  } finally {
    busy.value = false;
  }
};

const refresh = () => {
  if (busy.value) {
    refreshQueued = true;
    return;
  }

  refreshQueued = false;
  sync();
};

const scheduleRefresh = (delay: number) => {
  timer = window.setTimeout(() => {
    timer = undefined;
    refresh();
  }, Math.min(delay, 2147483647));
};

const scheduleRetry = () => {
  if (retries < 3) {
    retries += 1;
    scheduleRefresh(30_000 * retries);
  }
};

watch(
  busy,
  (loading) => {
    if (!loading && refreshQueued) {
      refresh();
    }
  },
  { flush: 'sync' },
);

watch(
  guess,
  (data) => {
    window.clearTimeout(timer);
    timer = undefined;
    position.value = undefined;
    days.value = Math.min(DEFAULT_GUESS_GRACE_DAYS, maxDays.value);

    if (!data) {
      return;
    }

    if (data.can_propose && data.is_admin) {
      position.value = data.options.find((item) => {
        return item.position === data.winning_position;
      })?.position;
    }

    let deadline = data.state === 'pending_settle' ? data.settle_at : undefined;

    if (data.state === 'open') {
      deadline = data.betting_closed ? data.settle_deadline : data.closes_at;
    }

    if (!deadline) {
      retries = 0;
      return;
    }

    const serverNow = data.server_now;
    const hasServerTime = typeof serverNow === 'number' && Number.isFinite(serverNow) && serverNow > 0;
    const now = hasServerTime ? serverNow * 1000 : Date.now();
    const delay = deadline * 1000 - now;

    if (delay <= 0) {
      scheduleRetry();
      return;
    }

    retries = 0;
    scheduleRefresh(delay + 1000);
  },
  { flush: 'sync' },
);

const resolvePending = async () => {
  if (await clearPending()) {
    refresh();
  }
};

const submit = async (action: GuessAction['action']) => {
  const data = guess.value;

  if (!data || busy.value || error.value || !data[`can_${action}`]) {
    return;
  }

  let change: GuessAction;
  let message: string;

  switch (action) {
    case 'extend': {
      const count = days.value;

      if (!validDays(count)) {
        return;
      }

      change = { action, body: { days: count, confirm: true } };
      message = t('enhancedTopic.guess.confirmExtend', { count });
      break;
    }
    case 'propose': {
      if (position.value === undefined || position.value === null) {
        return;
      }

      change = { action, body: { position: position.value, confirm: true } };
      const key = data.is_admin ? 'confirmRuling' : 'confirmPropose';
      message = t(`enhancedTopic.guess.${key}`, { result: optionLabel(position.value) });
      break;
    }
    case 'dispute': {
      if (!disputeReason.value) {
        return;
      }

      change = { action, body: { reason: disputeReason.value } };
      message = t('enhancedTopic.guess.confirmDispute');
      break;
    }
    default:
      change = { action, body: { confirm: true } };
      message = t(action === 'close' ? 'enhancedTopic.guess.confirmClose' : 'enhancedTopic.guess.confirmVoid');
  }

  try {
    await ElMessageBox.confirm(message, data.question, {
      type: 'warning',
      closeOnClickModal: false,
    });
  } catch {
    return;
  }

  if (data === guess.value && !error.value) {
    await sync(change);
  }
};

watch(
  () => {
    return props.isTopicRefreshing;
  },
  (refreshing, previous) => {
    if (previous && !refreshing) {
      refresh();
    }
  },
);

useResizeObserver(card, () => {
  updateScrollbar?.();
});

onMounted(refresh);

onBeforeUnmount(() => {
  controller.abort();
  window.clearTimeout(timer);
});
</script>

<template>
  <section ref="card" class="topic-guess" :aria-labelledby="heading" :aria-busy="busy">
    <div class="topic-guess-row">
      <span class="topic-guess-badge">{{ $t('enhancedTopic.guess.badge') }}</span>
      <h3 :id="heading">{{ guess?.question || $t('enhancedTopic.guessEditor.label') }}</h3>
      <span v-if="guess" class="topic-guess-status" :data-tone="tone">{{ status }}</span>
    </div>
    <div v-if="error || betMessage" class="topic-guess-row" role="alert">
      <span>{{ error || betMessage }}</span>
      <ElButton v-if="error || !pending || blocked" type="primary" :loading="busy" @click="refresh">
        {{ $t('enhancedTopic.guess.refresh') }}
      </ElButton>
    </div>
    <template v-if="guess">
      <div class="topic-guess-meta topic-guess-stats">
        <div class="topic-guess-row">
          <span>
            {{ $t('enhancedTopic.guess.pool') }}
            <strong>{{ guess.total_pool }}</strong> {{ $t('enhancedTopic.addons.points') }}
            <template v-if="guess.seed_amount">
              {{ $t('enhancedTopic.guess.seed', { amount: guess.seed_amount }) }}
            </template>
          </span>
          <span>
            <strong>{{ guess.bettor_count }}</strong> {{ $t('enhancedTopic.guess.participants') }}
          </span>
          <span>
            {{ $t('enhancedTopic.guess.range') }}
            <strong>{{ guess.min_bet }}–{{ guess.max_bet }}</strong> {{ $t('enhancedTopic.addons.points') }}
          </span>
          <span>
            {{ $t(guess.betting_closed ? 'enhancedTopic.guess.closedAt' : 'enhancedTopic.guess.closesAt') }}
            <strong>{{ time(guess.closed_at || guess.closes_at) }}</strong>
          </span>
          <span v-if="guess.state === 'open' && guess.settle_deadline">
            {{ $t('enhancedTopic.guess.deadline') }}
            <strong>{{ time(guess.settle_deadline) }}</strong>
            <strong v-if="guess.grace_extended_count">{{ $t('enhancedTopic.guess.extended') }}</strong>
          </span>
        </div>
      </div>
      <p v-if="notice || guess.note" class="topic-guess-notice" :data-tone="tone">
        {{ notice }}<template v-if="guess.note">{{ notice ? ' · ' : '' }}{{ guess.note }}</template>
      </p>
      <div class="topic-guess-options">
        <component
          :is="available && !guess.mine && !error ? 'label' : 'div'"
          v-for="option in guess.options"
          :key="option.position"
          :class="[
            'topic-guess-row',
            'topic-guess-option',
            { 'topic-guess-winner': guess.state === 'settled' && guess.winning_position === option.position },
          ]"
        >
          <span class="topic-guess-bar" :style="{ width: (option.percent || 0) + '%' }" aria-hidden="true"></span>
          <input
            v-if="available && !guess.mine && !error"
            v-model="choice"
            type="radio"
            :name="heading"
            :value="option.position"
            :disabled="busy"
          />
          <span class="topic-guess-label">{{ option.label }}</span>
          <ElTag
            v-if="guess.winning_position === option.position && guess.state === 'settled'"
            type="success"
            size="small"
            disable-transitions
          >
            {{ $t('enhancedTopic.guess.winner') }}
          </ElTag>
          <ElTag
            v-if="guess.winning_position === option.position && ['pending_settle', 'disputed'].includes(guess.state)"
            type="warning"
            size="small"
            disable-transitions
          >
            {{ $t('enhancedTopic.guess.proposed') }}
          </ElTag>
          <ElTag v-if="guess.mine?.position === option.position" size="small" disable-transitions>
            {{ $t('enhancedTopic.poll.myChoice') }}
          </ElTag>
          <span class="topic-guess-count">
            <strong>{{ option.pool_amount }} {{ $t('enhancedTopic.addons.points') }}</strong>
            · {{ $t('enhancedTopic.guess.tally', { count: option.bettor_count }) }}
            <template v-if="option.est_multiplier && guess.state !== 'expired' && guess.state !== 'refunded'">
              · {{ $t('enhancedTopic.guess.multiplier', { value: option.est_multiplier }) }}
            </template>
          </span>
        </component>
      </div>
      <a
        v-if="guess.logged_in === false && guess.state === 'open' && !guess.betting_closed"
        class="topic-guess-login"
        :href="loginHref"
        >{{ $t('enhancedTopic.guess.login') }}</a
      >
      <p v-if="guess.is_author && guess.state === 'open' && !guess.betting_closed">
        {{ $t('enhancedTopic.guess.author') }}
      </p>
      <p v-if="guess.mine" class="topic-guess-notice" :data-tone="personalTone">
        {{ $t('enhancedTopic.guess.mine', { label: optionLabel(guess.mine.position) }) }}
        <strong class="topic-guess-stake">{{ guess.mine.amount }} {{ $t('enhancedTopic.addons.points') }}</strong>
        <span v-if="guess.state === 'open' && !guess.betting_closed && maximum <= 0" class="topic-guess-limit">{{
          $t('enhancedTopic.guess.limitReached')
        }}</span>
        <strong v-if="personalResult" class="topic-guess-result"> → {{ personalResult }}</strong>
      </p>
      <template v-if="!error">
        <div v-if="pending" class="topic-guess-row topic-guess-notice" data-tone="warning">
          <span class="topic-guess-pending">{{
            $t('enhancedTopic.guessBet.pending', { label: optionLabel(pending.position), amount: pending.amount })
          }}</span>
          <template v-if="needsReview && !blocked">
            <span>{{ $t('enhancedTopic.guessBet.conflict') }}</span>
            <ElButton type="primary" :loading="busy" @click="refresh">{{ $t('enhancedTopic.guess.refresh') }}</ElButton>
            <ElButton :disabled="busy" @click="resolvePending">{{ $t('enhancedTopic.guessBet.clear') }}</ElButton>
          </template>
          <ElButton v-else type="primary" :disabled="blocked" :loading="busy" @click="submitBet">
            {{ $t('enhancedTopic.guessBet.retry') }}
          </ElButton>
        </div>
        <div v-else-if="available" class="topic-guess-panel">
          <div class="topic-guess-row">
            <span>{{ $t(guess.mine ? 'enhancedTopic.guessBet.topUp' : 'enhancedTopic.guessBet.stake') }}</span>
            <ElInputNumber
              v-model="amount"
              :min="minimum"
              :max="maximum"
              :disabled="busy"
              :aria-label="$t('enhancedTopic.guessBet.amount')"
            />
            <ElButton type="primary" :loading="busy" @click="submitBet">
              {{ $t(guess.mine ? 'enhancedTopic.guessBet.increase' : 'enhancedTopic.guessBet.join') }}
            </ElButton>
            <span v-if="typeof guess.balance === 'number'" class="topic-guess-meta">
              {{ $t('enhancedTopic.guessBet.balance', { balance: guess.balance }) }}
            </span>
          </div>
          <div v-if="betPresets.length" class="topic-guess-row">
            <ElButton v-for="value in betPresets" :key="value" size="small" :disabled="busy" @click="amount = value">
              {{ value }} {{ $t('enhancedTopic.addons.points') }}
            </ElButton>
          </div>
        </div>
        <details v-if="guess.can_dispute">
          <summary>
            <un-i-mdi-chevron-down class="topic-guess-chevron" aria-hidden="true" />
            {{ $t('enhancedTopic.guess.disputeTitle') }}
          </summary>
          <div class="topic-guess-row">
            <ElInput
              v-model="reason"
              type="textarea"
              :maxlength="MAX_REASON_LENGTH"
              :placeholder="$t('enhancedTopic.guess.reason')"
            />
            <ElButton type="primary" :disabled="busy || !disputeReason" @click="submit('dispute')">{{
              $t('enhancedTopic.guess.dispute')
            }}</ElButton>
          </div>
        </details>
        <div v-if="guess.can_propose || guess.can_close || guess.can_void" class="topic-guess-row topic-guess-actions">
          <template v-if="guess.can_propose">
            <ElSelect v-model="position" class="topic-guess-select" :placeholder="$t('enhancedTopic.guess.choose')">
              <ElOption v-for="item in guess.options" :key="item.position" :label="item.label" :value="item.position" />
            </ElSelect>
            <ElButton
              type="primary"
              :disabled="busy || position === undefined || position === null"
              @click="submit('propose')"
            >
              {{ $t(guess.is_admin ? 'enhancedTopic.guess.ruling' : 'enhancedTopic.guess.propose') }}
            </ElButton>
          </template>
          <ElButton v-if="guess.can_close" type="primary" :disabled="busy" @click="submit('close')">{{
            $t('enhancedTopic.guess.close')
          }}</ElButton>
          <ElButton v-if="guess.can_void" type="primary" :disabled="busy" @click="submit('void')">{{
            $t('enhancedTopic.guess.void')
          }}</ElButton>
        </div>
        <details v-if="guess.can_extend">
          <summary>
            <un-i-mdi-chevron-down class="topic-guess-chevron" aria-hidden="true" />
            {{
              $t(
                guess.is_admin && !guess.is_author ? 'enhancedTopic.guess.extendAdmin' : 'enhancedTopic.guess.extend',
                { max: maxDays },
              )
            }}
          </summary>
          <div class="topic-guess-row">
            <span>{{ $t('enhancedTopic.guess.extendBy') }}</span>
            <ElInputNumber
              v-model="days"
              :min="MIN_GUESS_GRACE_DAYS"
              :max="maxDays"
              :aria-label="$t('enhancedTopic.guess.days')"
            />
            <span>{{ $t('enhancedTopic.guess.dayUnit') }}</span>
            <ElButton type="primary" :disabled="busy || !validDays(days)" @click="submit('extend')">
              {{ $t('enhancedTopic.guess.extendAction') }}
            </ElButton>
          </div>
          <div v-if="presets.length" class="topic-guess-row">
            <ElButton v-for="count in presets" :key="count" size="small" @click="days = count">
              +{{ $t('enhancedTopic.addons.days', { days: count }, count) }}
            </ElButton>
          </div>
          <p v-if="guess.settle_deadline" class="topic-guess-meta">
            {{ $t('enhancedTopic.guess.extendHint', { time: time(guess.settle_deadline) }) }}
          </p>
        </details>
        <p
          v-else-if="guess.is_author && guess.state === 'open' && guess.grace_extended_count && guess.settle_deadline"
          class="topic-guess-meta topic-guess-notice"
          data-tone="info"
        >
          {{ $t('enhancedTopic.guess.extendUsed', { time: time(guess.settle_deadline) }) }}
        </p>
      </template>
      <details v-if="guess.participants?.length" :open="settled">
        <summary>
          <un-i-mdi-chevron-down class="topic-guess-chevron" aria-hidden="true" />
          {{
            $t(settled ? 'enhancedTopic.guess.payouts' : 'enhancedTopic.guess.records', {
              count: visibleRecords.length,
            })
          }}
        </summary>
        <div :class="['topic-guess-records', { 'topic-guess-settled': settled }]">
          <div class="topic-guess-record topic-guess-record-head">
            <span>{{ $t('enhancedTopic.guess.recordName') }}</span>
            <span>{{ $t('enhancedTopic.guess.recordChoice') }}</span>
            <span>{{ $t('enhancedTopic.guess.recordAmount') }}</span>
            <span v-if="settled">{{ $t('enhancedTopic.guess.recordPayout') }}</span>
          </div>
          <div v-for="item in visibleRecords" :key="item.uid" class="topic-guess-record">
            <a
              :href="API_USER + encodeURIComponent(item.username || item.uid)"
              :title="item.name"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ item.name }}
            </a>
            <span class="topic-guess-record-choice" :title="item.choice">{{ item.choice }}</span>
            <span>{{ item.amount }} {{ $t('enhancedTopic.addons.points') }}</span>
            <span v-if="settled">
              <strong v-if="(item.payout ?? 0) > 0">+{{ item.payout }} {{ $t('enhancedTopic.addons.points') }}</strong>
              <template v-else>—</template>
            </span>
          </div>
          <ElButton
            v-if="guess.participants.length > RECORD_LIMIT"
            class="topic-guess-record-toggle"
            link
            type="primary"
            :aria-expanded="showAllRecords"
            @click="showAllRecords = !showAllRecords"
          >
            {{
              showAllRecords
                ? $t('enhancedTopic.guess.recordCollapse')
                : $t('enhancedTopic.guess.recordShowAll', { count: guess.participants.length })
            }}
          </ElButton>
        </div>
      </details>
    </template>
  </section>
</template>

<style scoped lang="scss">
.topic-guess-chevron {
  flex: none;
  font-size: 18px;
}

.topic-guess {
  --topic-guess-gap: 12px;
  --topic-guess-accent: color-mix(in srgb, var(--el-color-primary) 65%, var(--el-text-color-primary));
  --topic-guess-success: color-mix(in srgb, var(--el-color-success) 65%, var(--el-text-color-primary));

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--topic-guess-gap);
  padding: 16px;
  margin-top: 15px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);

  h3,
  p {
    margin: 0;
  }

  h3 {
    flex: 1 1 120px;
    font-size: 16px;
    font-weight: 600;
  }

  [role='alert'] {
    color: var(--el-color-danger);
  }

  :deep(.el-input-number) {
    width: 126px;
  }

  details,
  .topic-guess-panel {
    padding: 12px;
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--el-border-radius-base);
  }

  details > * + *,
  .topic-guess-panel:not(.topic-guess-row) > * + * {
    margin-top: 8px;
  }

  summary {
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 10px 12px;
    margin: -12px;
    font-weight: 500;
    color: var(--topic-guess-accent);
    list-style: none;
    cursor: pointer;

    &:hover {
      color: color-mix(in srgb, var(--el-color-primary) 85%, var(--el-text-color-primary));
    }
  }

  details[open] > summary {
    padding-bottom: 0;
    margin-bottom: 0;
  }

  details[open] > summary .topic-guess-chevron {
    transform: rotate(180deg);
  }
}

.topic-guess-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}

.topic-guess-badge,
.topic-guess-status,
.topic-guess-notice {
  --topic-guess-tone: var(--el-color-primary);

  &[data-tone='warning'] {
    --topic-guess-tone: var(--el-color-warning);
  }

  &[data-tone='success'] {
    --topic-guess-tone: var(--el-color-success);
  }

  &[data-tone='danger'] {
    --topic-guess-tone: var(--el-color-danger);
  }

  &[data-tone='info'] {
    --topic-guess-tone: var(--el-text-color-secondary);
  }
}

.topic-guess-badge,
.topic-guess-status {
  padding: 3px 9px;
  font-size: 12px;
  font-weight: 600;
  color: color-mix(in srgb, var(--topic-guess-tone) 55%, var(--el-text-color-primary));
  background: color-mix(in srgb, var(--topic-guess-tone) 13%, var(--el-bg-color));
  border-radius: 999px;
}

.topic-guess-badge {
  --topic-guess-tone: #9766ed;
}

.topic-guess-status {
  margin-left: auto;
}

.topic-guess-notice,
.topic-guess-stats {
  padding: 10px 12px;
  border-radius: var(--el-border-radius-base);
}

.topic-guess-stats {
  font-variant-numeric: tabular-nums;
  background: var(--el-fill-color-light);

  .topic-guess-row {
    gap: 8px 24px;
    overflow: clip;
  }

  span {
    position: relative;
  }

  span + span::before {
    position: absolute;
    top: 50%;
    left: -12px;
    height: 1em;
    content: '';
    border-left: 1px solid var(--el-border-color);
    transform: translateY(-50%);
  }
}

.topic-guess-stats strong,
.topic-guess-count strong {
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.topic-guess-options {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--topic-guess-gap);
}

.topic-guess-label {
  font-weight: 500;
}

.topic-guess-actions {
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-light);
}

.topic-guess-login {
  color: var(--topic-guess-accent);
}

.topic-guess-meta,
.topic-guess-count,
.topic-guess-records {
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.topic-guess-option {
  position: relative;
  padding: 9px 12px;
  margin: 0;
  overflow: hidden;
  background: var(--el-fill-color-light);
  isolation: isolate;
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);

  &:is(label) {
    column-gap: 10px;
    cursor: pointer;

    &:hover {
      border-color: var(--el-color-primary-light-5);
    }
  }

  &:has(input:checked) {
    background: color-mix(in srgb, var(--el-color-primary) 10%, var(--el-bg-color));
    border-color: var(--el-color-primary);
  }

  input[type='radio'] {
    box-sizing: border-box;
    flex: none;
    width: 16px;
    height: 16px;
    margin: 0;
    appearance: none;
    cursor: inherit;
    background: var(--el-bg-color);
    border: 1px solid var(--el-text-color-secondary);
    border-radius: 50%;
    box-shadow: none;

    &:focus {
      outline: none;
    }

    &:checked {
      background: radial-gradient(circle, var(--el-color-primary) 42%, var(--el-bg-color) 48%);
      border-color: var(--el-color-primary);
    }

    @media (forced-colors: active) {
      appearance: auto;
    }
  }

  &:has(input:focus-visible) {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }
}

.topic-guess-count {
  margin-left: auto;
}

.topic-guess-bar {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: -1;
  background: color-mix(in srgb, var(--el-color-primary) 22%, transparent);
}

.topic-guess-winner {
  background: color-mix(in srgb, var(--el-color-success) 6%, var(--el-bg-color));
  border-color: color-mix(in srgb, var(--el-color-success) 65%, var(--el-border-color-light));

  .topic-guess-bar {
    background: color-mix(in srgb, var(--el-color-success) 22%, transparent);
  }
}

.topic-guess-select {
  width: min(100%, 240px);
}

.topic-guess-notice {
  --topic-guess-ink: var(--el-text-color-primary);
  --topic-guess-emphasis: color-mix(in srgb, var(--topic-guess-ink) 78%, black);

  color: var(--el-text-color-regular);
  background: color-mix(in srgb, var(--topic-guess-tone) 9%, var(--el-bg-color));

  html.gzkp-dark & {
    --topic-guess-emphasis: var(--topic-guess-ink);
  }

  html[data-gzkp-theme='light-solarized'] & {
    --topic-guess-ink: color-mix(in srgb, var(--el-text-color-primary) 82%, black);

    color: var(--topic-guess-ink);
  }

  strong {
    color: var(--topic-guess-ink);
  }

  &[data-tone='success'] .topic-guess-result,
  &[data-tone='primary'] .topic-guess-stake,
  .topic-guess-pending,
  .topic-guess-limit {
    font-weight: 600;
    color: color-mix(in srgb, var(--topic-guess-tone) 45%, var(--topic-guess-emphasis));
  }

  .topic-guess-limit {
    --topic-guess-tone: var(--el-color-warning);
  }
}

.topic-guess-records {
  container-type: inline-size;
}

.topic-guess-record {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) 8em;
  gap: 4px 12px;
  align-items: center;
  padding: 8px 4px;
  white-space: nowrap;

  .topic-guess-settled & {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) 8em 8em;
  }

  + .topic-guess-record {
    border-top: 1px solid var(--el-border-color-lighter);

    &:hover {
      background: var(--el-fill-color);
    }
  }

  > :nth-child(-n + 2) {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  > :nth-child(n + 3) {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  a {
    color: var(--topic-guess-accent);

    &:hover {
      text-decoration: underline;
    }
  }

  strong {
    color: var(--topic-guess-success);
  }
}

.topic-guess-record-head {
  padding-top: 0;
  color: var(--el-text-color-secondary);
}

.topic-guess-record-toggle {
  display: flex;
  margin: 8px auto 0;
}

@container (max-width: 560px) {
  .topic-guess-record {
    grid-template-columns: minmax(0, 1fr) auto;

    .topic-guess-settled & {
      grid-template-columns: minmax(0, 1fr) auto auto;

      strong::before {
        content: '→ ';
      }
    }
  }

  .topic-guess-record-head {
    display: none;
  }

  .topic-guess-record-choice {
    grid-area: 2 / 1 / 3 / -1;
  }
}
</style>
