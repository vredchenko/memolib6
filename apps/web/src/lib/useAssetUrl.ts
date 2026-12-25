import { useQuery } from "@tanstack/react-query";
import { queryClient } from "../api/query-client";
import { fetchAssetBlob, signAssetUrl } from "../api/storage";

const BLOB_KEY = "asset-blob";

// An object URL keeps its bytes in memory until it is revoked, so revoke each
// one when its query leaves the cache.
queryClient.getQueryCache().subscribe((event) => {
  if (event.type !== "removed" || event.query.queryKey[0] !== BLOB_KEY) return;
  const url = event.query.state.data;
  if (typeof url === "string") URL.revokeObjectURL(url);
});

export interface AssetUrl {
  url: string | undefined;
  failed: boolean;
}

/**
 * An object URL for an asset's file, usable as an `<img>` source. The bytes
 * are fetched with the session token, so no link to the file ever exists
 * outside this tab. Pass `width` for a thumbnail.
 */
export function useAssetUrl(id: string | null | undefined, width?: number): AssetUrl {
  const q = useQuery({
    queryKey: [BLOB_KEY, id, width ?? "full"],
    queryFn: async () => URL.createObjectURL(await fetchAssetBlob(id as string, width)),
    enabled: !!id,
    // A stored file never changes, so the bytes never go stale.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 5 * 60_000,
    retry: false,
  });
  return { url: q.data, failed: q.isError };
}

/**
 * A short-lived signed link, for content the browser must load itself (the
 * PDF preview). Re-signed on every mount; never cached past its lifetime.
 */
export function useSignedAssetUrl(id: string | null | undefined): AssetUrl {
  const q = useQuery({
    queryKey: ["asset-signed", id],
    queryFn: () => signAssetUrl(id as string),
    enabled: !!id,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  return { url: q.data, failed: q.isError };
}
