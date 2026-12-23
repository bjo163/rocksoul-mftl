import { useCallback, useEffect, useState } from "react";
import { fetchCorpusIndex } from "../api/client";
import type { CorpusIndex } from "../api/types";

export interface UseCorpusResult {
  index: CorpusIndex | null;
  loading: boolean;
  error: Error | null;
  reload: () => void;
}

export function useCorpus(): UseCorpusResult {
  const [index, setIndex] = useState<CorpusIndex | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);
  const [trigger, setTrigger] = useState<number>(0);

  const reload = useCallback(() => {
    setTrigger((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchCorpusIndex({ signal: controller.signal })
      .then((data) => {
        setIndex(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (controller.signal.aborted) return;
        setError(err);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [trigger]);

  return { index, loading, error, reload };
}

