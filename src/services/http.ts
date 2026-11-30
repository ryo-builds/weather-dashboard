import { REQUEST_TIMEOUT_MS } from '../config/constants';
import { ApiError } from '../types/weather';

export interface FetchJsonOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Executes an HTTP GET request returning parsed JSON, enforcing timeouts,
 * offline detection, and caller-driven AbortSignal cancellation.
 */
export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(
      'You appear to be offline. Check your internet connection and try again.',
      'offline',
    );
  }

  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = (): void => {
    controller.abort();
  };

  if (options.signal) {
    if (options.signal.aborted) {
      throw new ApiError('Request was cancelled.', 'aborted');
    }
    options.signal.addEventListener('abort', onCallerAbort, { once: true });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        `Weather service responded with status ${response.status}.`,
        'http',
        response.status,
      );
    }

    const data = (await response.json()) as unknown;
    if (data === null || typeof data !== 'object') {
      throw new ApiError('Received malformed JSON payload from weather service.', 'invalid-data');
    }

    return data as T;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (timedOut) {
      throw new ApiError('The request timed out. Please try again.', 'timeout');
    }

    if (options.signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new ApiError('Request was cancelled.', 'aborted');
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new ApiError('Network connection lost. Reconnect to refresh weather data.', 'offline');
    }

    throw new ApiError(
      'Unable to reach the weather service. Please check your connection and try again.',
      'network',
    );
  } finally {
    clearTimeout(timeoutId);
    if (options.signal) {
      options.signal.removeEventListener('abort', onCallerAbort);
    }
  }
}
