import { requestTopicAddon } from './topic-addon';

import type { TopicPoll, TopicPollVote, TopicPollVoterPage, TopicPollVoterQuery } from '@/types';

const requestPoll = <T>(path: string, signal: AbortSignal, body?: object): Promise<T> => {
  return requestTopicAddon<T>('poll', path, {
    signal,
    body,
  });
};

export const getTopicPoll = (pollId: string, signal: AbortSignal): Promise<TopicPoll> => {
  return requestPoll<TopicPoll>(pollId, signal);
};

export const voteInTopicPoll = (pollId: string, vote: TopicPollVote, signal: AbortSignal): Promise<TopicPoll> => {
  return requestPoll<TopicPoll>(`${pollId}/vote`, signal, vote);
};

export const closeTopicPoll = (pollId: string, signal: AbortSignal): Promise<TopicPoll> => {
  return requestPoll<TopicPoll>(`${pollId}/close`, signal, { confirm: true });
};

export const getTopicPollVoters = (
  pollId: string,
  query: TopicPollVoterQuery,
  signal: AbortSignal,
): Promise<TopicPollVoterPage> => {
  const params = new URLSearchParams({
    option: String(query.option),
    after: String(query.after),
  });

  return requestPoll<TopicPollVoterPage>(`${pollId}/voters?${params.toString()}`, signal);
};
