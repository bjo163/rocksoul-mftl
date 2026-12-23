import { useMemo } from "react";
import type { CorpusRecord } from "../api/types";

export function useRecordSearch(records: CorpusRecord[] | undefined, query: string): CorpusRecord[] {
  return useMemo(() => {
    if (!records || !records.length) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return records;

    const terms = needle.split(/\s+/).filter(Boolean);

    return records.filter((record) => {
      const searchBlob = [
        record.id,
        record.title,
        record.family,
        record.record_type,
        record.region ?? "",
        record.detail.tradition ?? "",
        record.detail.summary ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return terms.every((term) => searchBlob.includes(term));
    });
  }, [records, query]);
}

