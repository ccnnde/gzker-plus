import { t } from '@/i18n';
import { getXsrfToken } from '@/utils';
import { GZK_URL } from '@/constants';

const paths = {
  guess: '/api/guesses/',
  poll: '/api/polls/',
};

interface AddonResponse<T> {
  ok?: boolean;
  data?: T | null;
  message?: string;
}

class AddonRejectedError extends Error {}

const requestError = (kind: keyof typeof paths, result?: AddonResponse<unknown>) => {
  const message = typeof result?.message === 'string' ? result.message : '';
  const description = message || t(`enhancedTopic.${kind}.requestFailed`);

  if (kind === 'guess' && result?.ok === false) {
    return new AddonRejectedError(description);
  }

  return new Error(description);
};

export const fetchAddon = async <T extends AddonResponse<unknown>>(
  kind: keyof typeof paths,
  path: string,
  { signal, body }: { signal: AbortSignal; body?: object },
): Promise<T> => {
  const headers = new Headers({ Accept: 'application/json' });
  const init: RequestInit = {
    headers,
    signal,
    credentials: 'include',
    cache: 'no-store',
  };

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    headers.set('X-XSRFToken', getXsrfToken());
    init.method = 'POST';
    init.body = JSON.stringify(body);
  }

  const response = await fetch(GZK_URL + paths[kind] + path, init);
  const result = (await response.json().catch(() => {
    return undefined;
  })) as T | undefined;

  if (!result || (!response.ok && result.ok)) {
    throw requestError(kind, result);
  }

  return result;
};

export const requestTopicAddon = async <T>(
  kind: keyof typeof paths,
  path: string,
  options: { signal: AbortSignal; body?: object },
): Promise<T> => {
  const result = await fetchAddon<AddonResponse<T>>(kind, path, options);

  if (result.ok !== true || result.data === undefined || result.data === null) {
    throw requestError(kind, result);
  }

  return result.data;
};

export { AddonRejectedError };
export type { AddonResponse };
