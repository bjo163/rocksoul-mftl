import { useEffect, useState } from "react";
import { fetchClaimChallenge } from "../api/client";
import type { ClaimChallenge } from "../api/types";

export interface UseClaimChallengeResult {
  challenge: ClaimChallenge | null;
  loading: boolean;
  error: Error | null;
}

export function useClaimChallenge(claimId: string | null): UseClaimChallengeResult {
  const [challenge, setChallenge] = useState<ClaimChallenge | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!claimId) {
      setChallenge(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setChallenge(null);
    setLoading(true);
    setError(null);

    fetchClaimChallenge(claimId, { signal: controller.signal })
      .then((data) => {
        setChallenge(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (controller.signal.aborted) return;
        setChallenge(null);
        setError(err);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [claimId]);

  return { challenge, loading, error };
}

