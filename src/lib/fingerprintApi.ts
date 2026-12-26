// Typed client for the server/ FastAPI proxy. Mirrors server/app/schemas.py.

import { Platform } from "react-native";

export type AcoustIdLookupRequest = {
  fingerprint: string;
  duration: number;
};

export type AcoustIdRecording = {
  id: string;
  title: string;
  artists: string[];
  duration: number | null;
};

export type AcoustIdResult = {
  id: string;
  score: number;
  recordings: AcoustIdRecording[];
};

export type AcoustIdLookupResponse = {
  results: AcoustIdResult[];
};

export type MusicBrainzAlbum = {
  releaseId: string;
  releaseGroupId?: string | null;
  title: string;
  date: string | null;
};

export type MusicBrainzRecording = {
  id: string;
  title: string;
  artists: string[];
  artistCredit: string;
  durationMs: number | null;
  album: MusicBrainzAlbum | null;
};

export type ApiErrorKind =
  "not-configured" | "timeout" | "aborted" | "network" | "http";

export type ApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        kind: ApiErrorKind;
        status?: number;
        retryAfterSeconds?: number | null;
        message: string;
      };
    };

export type ApiRequestOptions = {
  timeoutMs?: number;
  signal?: AbortSignal;
};

const DEFAULT_TIMEOUT_MS = 15000;
const COVER_ART_TIMEOUT_MS = 30000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_BASE_DELAY_MS = 1000;
const DEFAULT_RETRY_MAX_DELAY_MS = 10000;

const RETRYABLE_HTTP_STATUSES = new Set([429, 502, 503, 504]);

const isTransientError = (
  error: Extract<ApiResult<unknown>, { ok: false }>["error"],
): boolean => {
  if (error.kind === "timeout" || error.kind === "network") return true;
  return (
    error.kind === "http" &&
    error.status !== undefined &&
    RETRYABLE_HTTP_STATUSES.has(error.status)
  );
};

const sleepWithSignal = (ms: number, signal?: AbortSignal): Promise<boolean> =>
  new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

export type RetryOptions = {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
};

/**
 * Retries transient API failures (`timeout`, `network`, HTTP 429/502/503/504)
 * with exponential backoff, honoring `Retry-After` when present (capped at
 * `maxDelayMs`). Raw API helpers remain single-attempt.
 */
export async function withTransientRetry<T>(
  operation: () => Promise<ApiResult<T>>,
  opts?: RetryOptions,
): Promise<ApiResult<T>> {
  const maxRetries = opts?.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = opts?.baseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
  const maxDelayMs = opts?.maxDelayMs ?? DEFAULT_RETRY_MAX_DELAY_MS;

  let attempt = 0;
  while (true) {
    const result = await operation();
    if (result.ok || attempt >= maxRetries || !isTransientError(result.error)) {
      return result;
    }
    const rawDelayMs =
      result.error.retryAfterSeconds != null
        ? result.error.retryAfterSeconds * 1000
        : baseDelayMs * 2 ** attempt;
    const delayMs = Math.min(maxDelayMs, Math.max(0, rawDelayMs));
    attempt += 1;
    const completed = await sleepWithSignal(delayMs, opts?.signal);
    if (!completed) {
      return {
        ok: false,
        error: { kind: "aborted", message: "Request aborted" },
      };
    }
  }
}

const getBaseUrl = (): string => {
  const raw = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
  // Android emulator maps 10.0.2.2 to the host loopback; localhost stays untouched on iOS.
  if (Platform.OS === "android" && __DEV__) {
    return raw.replace(
      /^(https?:\/\/)(?:localhost|127\.0\.0\.1)(?=[:/]|$)/i,
      "$110.0.2.2",
    );
  }
  return raw;
};

export const isFingerprintApiConfigured = (): boolean => getBaseUrl() !== "";

const parseRetryAfterSeconds = (header: string | null): number | null => {
  if (!header) return null;
  const value = header.trim();
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const dateMs = Date.parse(value);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, Math.round((dateMs - Date.now()) / 1000));
  }
  return null;
};

const genericHttpMessage = (status: number): string =>
  `Request failed (${status})`;

const extractDetail = async (response: Response): Promise<string | null> => {
  try {
    const body: unknown = await response.json();
    if (
      body !== null &&
      typeof body === "object" &&
      "detail" in body &&
      typeof (body as { detail: unknown }).detail === "string"
    ) {
      const detail = (body as { detail: string }).detail.trim();
      return detail ? detail.slice(0, 200) : null;
    }
  } catch {
    // No JSON body; fall back to a generic message.
  }
  return null;
};

/**
 * Shared fetch with base-URL/not-configured check, AbortController timeout
 * (composing any caller signal), and catch-to-ApiResult classification.
 * `handleResponse` executes INSIDE the timed try, before the `finally`
 * cleanup — the timeout/abort region therefore covers body reads
 * (`response.json()` / `response.arrayBuffer()` awaited by the handler),
 * not just the `fetch()` call itself; handler throws propagate to the
 * catch below (timeout precedence, then caller-aborted, then network).
 */
async function fetchWithTimeout<T>(
  path: string,
  init: RequestInit,
  opts: ApiRequestOptions | undefined,
  handleResponse: (response: Response) => Promise<ApiResult<T>>,
): Promise<ApiResult<T>> {
  if (opts?.signal?.aborted) {
    return {
      ok: false,
      error: { kind: "aborted", message: "Request aborted" },
    };
  }

  const baseUrl = getBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      error: {
        kind: "not-configured",
        message: "EXPO_PUBLIC_API_BASE_URL is not set",
      },
    };
  }

  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const callerSignal = opts?.signal;
  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
    });
    return await handleResponse(response);
  } catch (error) {
    if (timedOut) {
      return {
        ok: false,
        error: { kind: "timeout", message: "Request timed out" },
      };
    }
    if (callerSignal?.aborted) {
      return {
        ok: false,
        error: { kind: "aborted", message: "Request aborted" },
      };
    }
    return {
      ok: false,
      error: {
        kind: "network",
        message:
          error instanceof Error
            ? error.message.slice(0, 200)
            : "Network error",
      },
    };
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }
}

async function request<T>(
  path: string,
  init: RequestInit,
  opts?: ApiRequestOptions,
): Promise<ApiResult<T>> {
  return fetchWithTimeout(path, init, opts, async (response) => {
    if (!response.ok) {
      const retryAfterSeconds =
        response.status === 429 || response.status === 503
          ? parseRetryAfterSeconds(response.headers.get("Retry-After"))
          : null;
      const detail = await extractDetail(response);
      return {
        ok: false,
        error: {
          kind: "http",
          status: response.status,
          retryAfterSeconds,
          message: detail ?? genericHttpMessage(response.status),
        },
      };
    }

    // json() throws propagate to fetchWithTimeout's catch (inside the timed region).
    return { ok: true, data: (await response.json()) as T };
  });
}

export const lookupAcoustId = (
  req: AcoustIdLookupRequest,
  opts?: ApiRequestOptions,
): Promise<ApiResult<AcoustIdLookupResponse>> =>
  request<AcoustIdLookupResponse>(
    "/api/v1/acoustid/lookup",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    },
    opts,
  );

export const fetchCoverArt = async (
  kind: "release" | "release-group",
  mbid: string,
  opts?: ApiRequestOptions & { size?: 250 | 500 | 1200 },
): Promise<ApiResult<{ bytes: Uint8Array; contentType: string } | null>> => {
  const size = opts?.size ?? 500;
  const path = `/api/v1/coverart/${kind}/${encodeURIComponent(mbid)}?size=${size}`;
  const effectiveOpts: ApiRequestOptions =
    opts?.timeoutMs !== undefined
      ? opts
      : { ...opts, timeoutMs: COVER_ART_TIMEOUT_MS };

  return fetchWithTimeout(path, { method: "GET" }, effectiveOpts, async (response) => {
    if (response.status === 404) {
      return { ok: true, data: null };
    }

    if (!response.ok) {
      const retryAfterSeconds =
        response.status === 429 || response.status === 503
          ? parseRetryAfterSeconds(response.headers.get("Retry-After"))
          : null;
      const detail = await extractDetail(response);
      return {
        ok: false,
        error: {
          kind: "http",
          status: response.status,
          retryAfterSeconds,
          message: detail ?? genericHttpMessage(response.status),
        },
      };
    }

    const contentType = (response.headers.get("Content-Type") ?? "").trim();
    if (!contentType.toLowerCase().startsWith("image/")) {
      return {
        ok: false,
        error: {
          kind: "http",
          status: response.status,
          message: "Expected image response",
        },
      };
    }

    // arrayBuffer() throws propagate to fetchWithTimeout's catch (inside the timed region).
    return {
      ok: true,
      data: {
        bytes: new Uint8Array(await response.arrayBuffer()),
        contentType,
      },
    };
  });
};

export const getMusicBrainzRecording = (
  mbid: string,
  opts?: ApiRequestOptions,
): Promise<ApiResult<MusicBrainzRecording>> =>
  request<MusicBrainzRecording>(
    `/api/v1/musicbrainz/recording/${encodeURIComponent(mbid)}`,
    { method: "GET" },
    opts,
  );
