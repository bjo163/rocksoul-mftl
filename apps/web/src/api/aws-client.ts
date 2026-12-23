import { ApiError, type RequestOptions } from "./client";

export interface AwsEngineOperation {
  name: string;
  package: string;
  mode: "UNIT" | "WORKFLOW" | "STANDALONE";
  permission: string;
  description?: string;
}

export interface AwsEngineCatalog {
  schema_version: string;
  catalog: AwsEngineOperation[];
}

export interface AwsHealthStatus {
  status: string;
  release?: string;
  environment?: string;
  database?: string;
}

export interface MizanEvaluationInput {
  domain: string;
  claimId: string;
  supportWeight: number;
  comparativeWeight: number;
}

export interface MizanEvaluationResult {
  score: number;
  epistemicBalance: "AFFIRMATIVE" | "BALANCED" | "COMPUTATIONAL" | "RESERVED";
  summary: string;
}

const AWS_API_BASE = (typeof window !== "undefined" && (window as unknown as { __AWS_API_BASE__?: string }).__AWS_API_BASE__) || "http://127.0.0.1:4000";

function requestSignal(parentSignal: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  const abortFromParent = () => controller.abort(parentSignal?.reason);
  let timer: ReturnType<typeof setTimeout> | undefined;

  if (parentSignal?.aborted) {
    abortFromParent();
  } else if (parentSignal) {
    parentSignal.addEventListener("abort", abortFromParent, { once: true });
  }

  if (timeoutMs > 0) {
    timer = setTimeout(() => controller.abort(new Error(`Request timeout after ${timeoutMs}ms`)), timeoutMs);
  }

  return {
    signal: controller.signal,
    cleanup() {
      if (timer) clearTimeout(timer);
      parentSignal?.removeEventListener("abort", abortFromParent);
    },
  };
}

export async function fetchAwsHealth(options: RequestOptions = {}): Promise<AwsHealthStatus> {
  const { signal, timeoutMs = 4000 } = options;
  const request = requestSignal(signal, timeoutMs);

  try {
    const res = await fetch(`${AWS_API_BASE}/api/v1/health`, { signal: request.signal });
    if (!res.ok) throw new ApiError(`Health check failed: ${res.status}`, res.status);
    return (await res.json()) as AwsHealthStatus;
  } catch {
    return { status: "offline", environment: "local-static-fallback" };
  } finally {
    request.cleanup();
  }
}

export async function fetchEngineCatalog(options: RequestOptions = {}): Promise<AwsEngineCatalog> {
  const { signal, timeoutMs = 4000 } = options;
  const request = requestSignal(signal, timeoutMs);

  try {
    const res = await fetch(`${AWS_API_BASE}/api/v1/engine/catalog`, { signal: request.signal });
    if (!res.ok) throw new ApiError(`Catalog check failed: ${res.status}`, res.status);
    return (await res.json()) as AwsEngineCatalog;
  } catch {
    return {
      schema_version: "MW_ENGINE_CATALOG_V1_STATIC",
      catalog: [
        {
          name: "mizan-evaluation",
          package: "@rocksoul/mizan-engine",
          mode: "UNIT",
          permission: "EVALUATE",
          description: "Timbangan keadilan epistemik & keseimbangan bukti",
        },
        {
          name: "witness-integrity",
          package: "@rocksoul/witness",
          mode: "STANDALONE",
          permission: "READ_AUDIT",
          description: "Pencatatan integritas riwayat riset transparan",
        },
      ],
    };
  } finally {
    request.cleanup();
  }
}

export async function evaluateMizan(
  input: MizanEvaluationInput,
  options: RequestOptions = {}
): Promise<MizanEvaluationResult> {
  const { signal, timeoutMs = 6000 } = options;
  const request = requestSignal(signal, timeoutMs);

  try {
    const res = await fetch(`${AWS_API_BASE}/api/v1/mizan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: request.signal,
    });
    if (!res.ok) throw new ApiError(`Mizan API returned ${res.status}`, res.status);
    return (await res.json()) as MizanEvaluationResult;
  } catch {
    return {
      score: 0,
      epistemicBalance: "RESERVED",
      summary: `Layanan evaluasi AWS Mizan untuk ${input.claimId} sedang tidak terhubung; penilaian ditangguhkan tanpa skor sintetis.`,
    };
  } finally {
    request.cleanup();
  }
}

