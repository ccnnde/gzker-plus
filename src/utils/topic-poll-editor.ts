import { t } from '@/i18n';

import type { TopicGuessDraft, TopicPollDraft, TopicPollEditData } from '@/types';

const DAY_SECONDS = 86400;

export const MIN_POLL_OPTIONS = 2;
export const MAX_POLL_OPTIONS = 20;
export const MAX_POLL_OPTION_LENGTH = 100;
export const MAX_POLL_QUESTION_LENGTH = 160;
export const MIN_POLL_DURATION_MS = 60 * 1000;
export const MAX_POLL_DURATION_MS = 7 * DAY_SECONDS * 1000;
export const MAX_GUESS_OPTIONS = 10;
export const DEFAULT_GUESS_GRACE_DAYS = 7;
export const MIN_GUESS_GRACE_DAYS = 1;
export const MAX_GUESS_GRACE_DAYS = 30;
export const GUESS_GRACE_PRESETS = [DEFAULT_GUESS_GRACE_DAYS, 14, MAX_GUESS_GRACE_DAYS];
export const MIN_GUESS_DURATION_MS = 10 * MIN_POLL_DURATION_MS;
export const MAX_GUESS_DURATION_MS = 30 * DAY_SECONDS * 1000;

export const formatPollDeadline = (timestamp: number): string => {
  const date = new Date(timestamp);
  const localTime = timestamp - date.getTimezoneOffset() * 60000;

  return new Date(localTime).toISOString().slice(0, 16);
};

export const createPollDraft = (): TopicPollDraft => {
  return {
    enabled: true,
    question: '',
    options: ['', ''],
    maxChoices: 1,
    public: false,
    revote: true,
    results: 'always',
    deadline: formatPollDeadline(Date.now() + 3 * DAY_SECONDS * 1000),
  };
};

export const createGuessDraft = (): TopicGuessDraft => {
  return {
    question: '',
    options: ['', ''],
    deadline: formatPollDeadline(Date.now() + DAY_SECONDS * 1000),
    graceDays: DEFAULT_GUESS_GRACE_DAYS,
    minBet: 1,
    maxBet: 100,
    seedAmount: 0,
  };
};

export const parsePollDraft = (value: string, revisionRequired: boolean): TopicPollDraft => {
  try {
    const poll = JSON.parse(value) as TopicPollEditData;

    const validQuestion = typeof poll.question === 'string';
    const validOptions =
      Array.isArray(poll.options) &&
      poll.options.every((option) => {
        return typeof option === 'string';
      });

    if (!validQuestion || !validOptions) {
      throw new Error();
    }

    const validMaxChoices = Number.isInteger(poll.max_choices);
    const validSwitches = typeof poll.public === 'boolean' && typeof poll.revote === 'boolean';
    const validResults = ['always', 'after_vote', 'after_close'].includes(poll.results);
    const validDeadline = Number.isFinite(poll.closes_at);

    if (!validMaxChoices || !validSwitches || !validResults || !validDeadline) {
      throw new Error();
    }

    const validRevision = Number.isInteger(poll.revision) && (poll.revision ?? 0) >= 1;

    if (revisionRequired && !validRevision) {
      throw new Error();
    }

    return {
      enabled: true,
      question: poll.question,
      options: poll.options,
      maxChoices: poll.max_choices,
      public: poll.public,
      revote: poll.revote,
      results: poll.results,
      deadline: formatPollDeadline(poll.closes_at * 1000),
      revision: poll.revision,
    };
  } catch {
    throw new Error(t('enhancedTopic.pollEditor.loadFailed'));
  }
};

export const getChoiceErrors = (
  draft: TopicPollDraft | TopicGuessDraft,
  now: number = Date.now(),
): Record<string, string> => {
  const errors: Record<string, string> = {};

  const guess = 'minBet' in draft;
  const messages = guess ? 'enhancedTopic.guessEditor' : 'enhancedTopic.pollEditor';
  const maxOptions = guess ? MAX_GUESS_OPTIONS : MAX_POLL_OPTIONS;

  if (!draft.question.trim()) {
    errors.question = t(`${messages}.missingQuestion`);
  } else if (draft.question.length > MAX_POLL_QUESTION_LENGTH) {
    errors.question = t(`${messages}.questionTooLong`);
  }

  if (draft.options.length < MIN_POLL_OPTIONS || draft.options.length > maxOptions) {
    errors.options = t(`${messages}.invalidOptions`);
  }

  const normalized = draft.options.map((option) => {
    return option.trim().normalize('NFKC').toLowerCase();
  });

  draft.options.forEach((option, index) => {
    const value = option.trim();
    const duplicated = normalized.some((candidate, candidateIndex) => {
      return candidateIndex !== index && candidate === normalized[index];
    });

    if (!value) {
      errors[`options.${index}`] = t(`${messages}.missingOption`);
    } else if (value.length > MAX_POLL_OPTION_LENGTH) {
      errors[`options.${index}`] = t('enhancedTopic.pollEditor.optionTooLong');
    } else if (duplicated) {
      errors[`options.${index}`] = t(`${messages}.duplicateOptions`);
    }
  });

  const closesAt = new Date(draft.deadline).getTime();
  const duration = closesAt - now;
  const minDuration = guess ? MIN_GUESS_DURATION_MS : MIN_POLL_DURATION_MS;
  const maxDuration = guess ? MAX_GUESS_DURATION_MS : MAX_POLL_DURATION_MS;

  if (!Number.isFinite(duration) || duration < minDuration || duration > maxDuration) {
    errors.deadline = t(`${messages}.invalidDeadline`);
  }

  if (guess) {
    return errors;
  }

  if (!Number.isInteger(draft.maxChoices) || draft.maxChoices < 1 || draft.maxChoices > draft.options.length) {
    errors.maxChoices = t('enhancedTopic.pollEditor.invalidMaxChoices');
  }

  if (!['always', 'after_vote', 'after_close'].includes(draft.results)) {
    errors.results = t('enhancedTopic.pollEditor.invalidResults');
  }

  return errors;
};

export const serializePoll = (draft: TopicPollDraft): string => {
  const options = draft.options.map((option) => {
    return option.trim();
  });

  return JSON.stringify({
    question: draft.question.trim(),
    options,
    max_choices: draft.maxChoices,
    public: draft.public,
    revote: draft.revote,
    results: draft.results,
    closes_at: Math.floor(new Date(draft.deadline).getTime() / 1000),
    ...(draft.revision ? { revision: draft.revision } : {}),
  });
};
