import { t } from '@/i18n';
import { MAX_GUESS_GRACE_DAYS, MIN_GUESS_GRACE_DAYS, serializePoll } from '@/utils/topic-poll-editor';

import type { TopicBountyDraft, TopicForm, TopicGuessDraft } from '@/types';

const BOUNTY_DAYS = [1, 3, 7];
const MIN_BOUNTY_AMOUNT = 5;
const MAX_BOUNTY_AMOUNT = 100;
const BOUNTY_PRESETS = [MIN_BOUNTY_AMOUNT, 10, 20, 50, MAX_BOUNTY_AMOUNT];
const MIN_GUESS_BET = 1;
const MAX_GUESS_BET = 500;
const MIN_GUESS_SEED = 5;
const MAX_GUESS_SEED = 500;

const formatPointBalance = (balance: number | undefined): string => {
  return balance === undefined
    ? t('enhancedTopic.addons.balanceLoading')
    : t('enhancedTopic.addons.balance', { balance });
};

const inRange = (value: number | null, min: number, max: number): value is number => {
  return value !== null && Number.isInteger(value) && value >= min && value <= max;
};

const getPointErrors = (draft: TopicBountyDraft | TopicGuessDraft, balance?: number): Record<string, string> => {
  const errors: Record<string, string> = {};

  if ('amount' in draft) {
    if (!inRange(draft.amount, MIN_BOUNTY_AMOUNT, MAX_BOUNTY_AMOUNT)) {
      errors.amount = t('enhancedTopic.bountyEditor.invalidAmount');
    } else if (balance !== undefined && draft.amount > balance) {
      errors.amount = t('enhancedTopic.addons.insufficient', { balance });
    }

    if (!BOUNTY_DAYS.includes(draft.days)) {
      errors.days = t('enhancedTopic.bountyEditor.invalidDays');
    }

    return errors;
  }

  const { minBet, maxBet, seedAmount } = draft;

  if (!inRange(draft.graceDays, MIN_GUESS_GRACE_DAYS, MAX_GUESS_GRACE_DAYS)) {
    errors.graceDays = t('enhancedTopic.guessEditor.invalidGrace');
  }

  if (!inRange(minBet, MIN_GUESS_BET, MAX_GUESS_BET)) {
    errors.minBet = t('enhancedTopic.guessEditor.invalidBet');
  }

  if (!inRange(maxBet, MIN_GUESS_BET, MAX_GUESS_BET)) {
    errors.maxBet = t('enhancedTopic.guessEditor.invalidBet');
  } else if (minBet !== null && minBet > maxBet) {
    errors.maxBet = t('enhancedTopic.guessEditor.invalidRange');
  }

  if (seedAmount !== null && seedAmount !== 0) {
    if (!inRange(seedAmount, MIN_GUESS_SEED, MAX_GUESS_SEED)) {
      errors.seedAmount = t('enhancedTopic.guessEditor.invalidSeed');
    } else if (balance !== undefined && seedAmount > balance) {
      errors.seedAmount = t('enhancedTopic.addons.insufficient', { balance });
    }
  }

  return errors;
};

const serializeGuess = (draft: TopicGuessDraft): string => {
  const options = draft.options.map((option) => {
    return option.trim();
  });

  return JSON.stringify({
    question: draft.question.trim(),
    options,
    closes_at: Math.floor(new Date(draft.deadline).getTime() / 1000),
    grace_days: draft.graceDays,
    min_bet: draft.minBet,
    max_bet: draft.maxBet,
    seed_amount: draft.seedAmount ?? 0,
  });
};

const serializeTopicAddons = (form: TopicForm): Record<string, string> => {
  const { poll, bounty, guess } = form;
  const mode = form.mode ?? (poll?.enabled ? 'poll' : 'none');
  const fields = {
    gzk_addon_mode: mode,
    gzk_poll_required: mode === 'poll' ? '1' : '0',
    gzk_poll: '',
    gzk_bounty: '',
    gzk_guess: '',
  };

  if (mode === 'poll' && poll) {
    fields.gzk_poll = serializePoll(poll);
  } else if (mode === 'bounty' && bounty) {
    fields.gzk_bounty = JSON.stringify({
      amount: bounty.amount,
      days: bounty.days,
    });
  } else if (mode === 'guess' && guess) {
    fields.gzk_guess = serializeGuess(guess);
  } else if (mode !== 'none') {
    throw new Error(t('enhancedTopic.createTopicFailed'));
  }

  return fields;
};

export {
  BOUNTY_DAYS,
  BOUNTY_PRESETS,
  formatPointBalance,
  getPointErrors,
  MAX_BOUNTY_AMOUNT,
  MAX_GUESS_BET,
  MAX_GUESS_SEED,
  MIN_BOUNTY_AMOUNT,
  MIN_GUESS_BET,
  serializeTopicAddons,
};
