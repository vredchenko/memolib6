import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";

/** Shorter queries match too much to be worth a request. */
const MIN_LENGTH = 2;
const DEBOUNCE_MS = 200;

/**
 * Full-text search for what is typed in the search box. Returns the excerpt
 * for each matching memo, by id, or null when the query is too short to send.
 * While a new query is in flight the previous results stay, so the list does
 * not flicker on every keystroke.
 */
export function useMemoSearch(query: string): Map<string, string> | null {
  const trimmed = query.trim();
  const [debounced, setDebounced] = useState(trimmed);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(trimmed), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [trimmed]);

  const enabled = debounced.length >= MIN_LENGTH;
  const { data } = useQuery({
    queryKey: ["search", "memos", debounced],
    queryFn: () => api.search.memos(debounced),
    enabled,
    placeholderData: keepPreviousData,
    // Bodies change as the user writes; never answer a search from memory.
    staleTime: 0,
    gcTime: 0,
  });

  return useMemo(() => {
    if (trimmed.length < MIN_LENGTH || !data) return null;
    return new Map(data.map((hit) => [hit.id, hit.snippet]));
  }, [trimmed, data]);
}
