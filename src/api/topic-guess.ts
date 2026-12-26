import { t } from '@/i18n';

import { fetchAddon, requestTopicAddon } from './topic-addon';

import type { GuessAction, GuessBet, TopicGuess } from '@/types';
import type { AddonResponse } from './topic-addon';

interface GuessBetResponse extends AddonResponse<TopicGuess> {
  bet_request_id?: string;
}

export const submitGuessBet = async (
  guessId: string,
  bet: GuessBet,
  signal: AbortSignal,
): Promise<GuessBetResponse> => {
  const timeout = AbortSignal.timeout(15_000);
  const result = await fetchAddon<GuessBetResponse>('guess', `${guessId}/bet`, {
    signal: AbortSignal.any([signal, timeout]),
    body: bet,
  });

  if (result.bet_request_id !== bet.request_id || (result.ok !== false && (result.ok !== true || !result.data))) {
    throw new Error(t('enhancedTopic.guessBet.unknown'));
  }

  return result;
};

export const requestGuess = (guessId: string, signal: AbortSignal, change?: GuessAction): Promise<TopicGuess> => {
  const path = change ? guessId + '/' + change.action : guessId;

  return requestTopicAddon<TopicGuess>('guess', path, {
    signal,
    body: change?.body,
  });
};
