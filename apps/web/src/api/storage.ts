import { supabase } from "./supabase";
import { MemolibApiError } from "./types";

/**
 * Files behind asset rows. One private bucket; an asset's file is stored
 * under the asset's id. Nothing here hands out a long-lived URL:
 * see docs/decisions/0003-private-assets-without-long-lived-urls.md.
 */
const BUCKET = "assets";
const bucket = () => supabase.storage.from(BUCKET);

/** Seconds a link made by `openAsset` stays valid: long enough to start loading. */
const OPEN_LINK_TTL = 60;

function fail(action: string, message: string): never {
  throw new MemolibApiError("internal_error", `${action} failed: ${message}`);
}

export async function uploadAssetFile(id: string, file: File): Promise<void> {
  const { error } = await bucket().upload(id, file, {
    contentType: file.type || "application/octet-stream",
  });
  if (error) fail("upload", error.message);
}

/** Removes stored files. Ids with no stored file are ignored. */
export async function removeAssetFiles(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await bucket().remove(ids);
  if (error) fail("removing stored files", error.message);
}

/**
 * The file's bytes, fetched with the session token. With `width`, a
 * downscaled rendition from the image transformation service; if that
 * cannot handle the file (SVG, for one), the original is returned.
 */
export async function fetchAssetBlob(id: string, width?: number): Promise<Blob> {
  if (width) {
    const thumb = await bucket().download(id, {
      transform: { width, height: width, resize: "contain" },
    });
    if (thumb.data) return thumb.data;
  }
  const { data, error } = await bucket().download(id);
  if (error || !data) fail("download", error?.message ?? "no data");
  return data;
}

/** A link to the file that works without a session, for a short time. */
export async function signAssetUrl(id: string): Promise<string> {
  const { data, error } = await bucket().createSignedUrl(id, OPEN_LINK_TTL);
  if (error || !data) fail("creating a link", error?.message ?? "no data");
  return data.signedUrl;
}

/**
 * Opens the file in a new tab through a short-lived signed link, so the
 * browser streams it natively. The tab is opened before the link is ready,
 * because browsers only allow a pop-up directly from the click.
 */
export async function openAsset(id: string): Promise<void> {
  const tab = window.open("", "_blank");
  try {
    const url = await signAssetUrl(id);
    if (tab) {
      tab.opener = null;
      tab.location.replace(url);
    } else {
      window.location.assign(url);
    }
  } catch (err) {
    tab?.close();
    throw err;
  }
}
