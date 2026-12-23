import { API_ENDPOINTS } from "./endpoints";
import type { ClaimChallenge, CorpusIndex } from "./types";

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly endpoint?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function requestJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const { signal, timeoutMs = 8000 } = options;
  const controller = new AbortController();

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  if (timeoutMs > 0) {
    timeoutId = setTimeout(() => controller.abort(new Error(`Request timeout after ${timeoutMs}ms`)), timeoutMs);
  }

  const handleParentAbort = () => {
    controller.abort(signal?.reason);
  };

  if (signal) {
    if (signal.aborted) {
      controller.abort(signal.reason);
    } else {
      signal.addEventListener("abort", handleParentAbort, { once: true });
    }
  }

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new ApiError(`HTTP error ${response.status} fetching ${url}`, response.status, url);
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("json")) {
      throw new ApiError(`Unexpected content-type "${contentType || "unknown"}" fetching ${url}`, response.status, url);
    }
    return (await response.json()) as T;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    const isAbort = (err as { name?: string })?.name === "AbortError";
    const msg = isAbort ? `Request aborted for ${url}` : `Network failure fetching ${url}`;
    throw new ApiError(msg, undefined, url);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", handleParentAbort);
  }
}

export async function fetchCorpusIndex(options?: RequestOptions): Promise<CorpusIndex> {
  return requestJson<CorpusIndex>(API_ENDPOINTS.CORPUS_INDEX, options);
}

export async function fetchClaimChallenge(claimId: string, options?: RequestOptions): Promise<ClaimChallenge> {
  const url = API_ENDPOINTS.CLAIM_CHALLENGE(claimId);
  let payload: { data?: ClaimChallenge } | ClaimChallenge;
  try {
    payload = await requestJson<{ data?: ClaimChallenge } | ClaimChallenge>(url, options);
  } catch (err: unknown) {
    if (options?.signal?.aborted) throw err;
    payload = await requestJson<{ data?: ClaimChallenge } | ClaimChallenge>(
      API_ENDPOINTS.CLAIM_CHALLENGE_STATIC(claimId),
      options
    );
  }
  if (payload && typeof payload === "object" && "data" in payload && payload.data) {
    return payload.data;
  }
  return payload as ClaimChallenge;
}

