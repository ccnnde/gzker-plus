import { computed, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import { t } from '@/i18n';
import { submitGuessBet } from '@/api/topic-guess';
import { MIN_GUESS_BET } from '@/utils/topic-addons';

import type { Ref } from 'vue';
import type { GuessBet, TopicGuess } from '@/types';

const amounts = [1, 5, 10, 20, 50, 100];

const readBet = (key: string, data: TopicGuess) => {
  const raw = sessionStorage.getItem(key);

  if (raw === null) {
    return;
  }

  const bet: GuessBet = JSON.parse(raw);
  const known = data.options.some((option) => {
    return option.position === bet.position;
  });

  if (!known || bet.viewer_id !== data.viewer_id || !/^[a-f0-9]{32}$/.test(bet.request_id)) {
    throw new Error();
  }

  if (!Number.isInteger(bet.amount) || bet.amount < MIN_GUESS_BET || bet.amount > data.max_bet) {
    throw new Error();
  }

  return bet;
};

interface BetContext {
  guessId: Ref<string>;
  guess: Ref<TopicGuess | undefined>;
  busy: Ref<boolean>;
  signal: AbortSignal;
}

export const useGuessBet = ({ guessId, guess, busy, signal }: BetContext) => {
  const choice = ref<number>();
  const amount = ref<number>();
  const pending = ref<GuessBet>();
  const message = ref('');
  const blocked = ref(false);
  const key = computed(() => {
    return `gzk:guess:pending:${guess.value?.viewer_id}:${guessId.value}`;
  });

  const minimum = computed(() => {
    const data = guess.value;

    return data && !data.mine ? data.min_bet : MIN_GUESS_BET;
  });

  const maximum = computed(() => {
    const data = guess.value;

    return data ? data.max_bet - (data.mine?.amount ?? 0) : 0;
  });

  const presets = computed(() => {
    return amounts.filter((value) => {
      return value >= minimum.value && value <= maximum.value;
    });
  });

  const canBet = computed(() => {
    const data = guess.value;

    return Boolean(
      data?.viewer_id &&
        data.logged_in !== false &&
        data.can_bet &&
        data.state === 'open' &&
        !data.betting_closed &&
        !data.is_author,
    );
  });

  const needsReview = computed(() => {
    const mine = guess.value?.mine;

    return !!pending.value && (!canBet.value || (!!mine && mine.position !== pending.value.position));
  });

  const available = computed(() => {
    return Boolean(canBet.value && !pending.value && !blocked.value && maximum.value >= minimum.value);
  });

  const validation = computed(() => {
    if (pending.value) {
      return '';
    }

    const value = amount.value;
    const balance = guess.value?.balance;

    if (!value || !Number.isInteger(value) || value < minimum.value || value > maximum.value) {
      return t('enhancedTopic.guessBet.range', {
        min: minimum.value,
        max: maximum.value,
      });
    }

    if (typeof balance === 'number' && value > balance) {
      return t('enhancedTopic.guessBet.insufficient');
    }

    return '';
  });

  const storageError = () => {
    blocked.value = true;
    message.value = t('enhancedTopic.guessBet.storage');
  };

  watch(
    guess,
    (data) => {
      pending.value = undefined;
      message.value = '';
      blocked.value = false;

      if (!data?.viewer_id || data.is_author) {
        return;
      }

      choice.value = data.mine?.position ?? data.options[0]?.position;
      amount.value = Math.min(maximum.value, Math.max(minimum.value, 10));

      try {
        pending.value = readBet(key.value, data);
      } catch {
        storageError();
      }
    },
    { flush: 'sync' },
  );

  const changed = () => {
    blocked.value = true;
    message.value = t('enhancedTopic.guessBet.changed');
  };

  const clearRecord = (storageKey: string, bet: GuessBet) => {
    try {
      const data = guess.value;

      if (!data || storageKey !== key.value || JSON.stringify(readBet(storageKey, data)) !== JSON.stringify(bet)) {
        changed();
        return false;
      }

      sessionStorage.removeItem(storageKey);
      pending.value = undefined;
      message.value = '';
      return true;
    } catch {
      storageError();
      return false;
    }
  };

  const clearPending = async () => {
    const bet = pending.value;
    const data = guess.value;

    if (!data || !bet || busy.value || !needsReview.value || blocked.value) {
      return false;
    }

    try {
      await ElMessageBox.confirm(t('enhancedTopic.guessBet.confirmClear'), data.question, {
        type: 'warning',
        closeOnClickModal: false,
      });
    } catch {
      return false;
    }

    if (signal.aborted || busy.value || pending.value !== bet || guess.value !== data) {
      return false;
    }

    return clearRecord(key.value, bet);
  };

  const send = async (bet: GuessBet) => {
    const storageKey = key.value;
    message.value = '';

    try {
      const result = await submitGuessBet(guessId.value, bet, signal);

      if (signal.aborted) {
        return;
      }

      if (!clearRecord(storageKey, bet)) {
        return;
      }

      if (result.ok && result.data) {
        guess.value = result.data;
      } else {
        ElMessage.error(result.message || t('enhancedTopic.guess.requestFailed'));
      }
    } catch {
      message.value = t('enhancedTopic.guessBet.unknown');
    }
  };

  const canSubmit = computed(() => {
    if (busy.value || blocked.value || needsReview.value || signal.aborted) {
      return false;
    }

    return Boolean(pending.value || available.value);
  });

  const getBetPrompt = (label: string, value: number) => {
    const params = { label, amount: value };

    if (pending.value) {
      return t('enhancedTopic.guessBet.confirmRetry', params);
    }

    const mine = guess.value?.mine;

    if (mine) {
      return t('enhancedTopic.guessBet.confirmIncrease', {
        ...params,
        total: mine.amount + value,
      });
    }

    return t('enhancedTopic.guessBet.confirm', params);
  };

  const submitBet = async () => {
    const data = guess.value;
    const retry = pending.value;

    if (!data?.viewer_id || !canSubmit.value) {
      return;
    }

    if (validation.value) {
      ElMessage.error(validation.value);
      return;
    }

    const value = retry?.amount ?? amount.value;
    const selected = retry?.position ?? choice.value;
    const option = data.options.find((item) => {
      return item.position === selected;
    });

    if (!option || !value || (data.mine && data.mine.position !== selected)) {
      return;
    }

    const prompt = getBetPrompt(option.label, value);

    try {
      await ElMessageBox.confirm(prompt, data.question, {
        type: 'warning',
        closeOnClickModal: false,
      });
    } catch {
      return;
    }

    if (signal.aborted || !canSubmit.value || guess.value !== data || pending.value !== retry) {
      return;
    }

    if (validation.value) {
      return;
    }

    busy.value = true;

    try {
      const saved = readBet(key.value, data);

      if (JSON.stringify(saved) !== JSON.stringify(retry)) {
        changed();
        return;
      }

      const bet = retry ?? {
        position: option.position,
        amount: value,
        viewer_id: data.viewer_id,
        request_id: crypto.randomUUID().replaceAll('-', ''),
      };

      sessionStorage.setItem(key.value, JSON.stringify(bet));
      pending.value = bet;

      await send(bet);
    } catch {
      storageError();
    } finally {
      busy.value = false;
    }
  };

  return {
    choice,
    amount,
    available,
    minimum,
    maximum,
    presets,
    pending,
    message,
    blocked,
    needsReview,
    clearPending,
    submitBet,
  };
};
