import clsx from "clsx";
import type { Asset } from "../../api/types";
import { iconFor, isImage } from "../../lib/assetKinds";
import { useAssetUrl } from "../../lib/useAssetUrl";

interface Props {
  asset: Asset;
  /** Requested thumbnail width (px). */
  size: number;
  /** Lucide icon size (px) for the non-image / failed fallback. */
  iconSize: number;
}

/**
 * Inner content of an attachment card's `.attach-thumb` box: a lazy raster
 * thumbnail that degrades gracefully. While the image loads a shimmer skeleton
 * fills the box; once it loads it fades in. If the asset isn't an image, or
 * the download fails, it falls back to the file-type icon instead of leaving
 * an empty box. The bytes are fetched with the session token (`useAssetUrl`).
 *
 * Fixes #121, where a memo with 299 attachments rendered as a wall of blank
 * placeholders: uncontrolled native-lazy `<img>` tags with no loading or error
 * affordance. Pair this with grid windowing so we never fire hundreds of image
 * loads at once.
 */
export function AssetThumb({ asset, size, iconSize }: Props) {
  const Icon = iconFor(asset);
  const image = isImage(asset);
  const { url, failed } = useAssetUrl(image ? asset.id : null, size);

  if (!image || failed) return <Icon size={iconSize} strokeWidth={1.2} />;
  if (!url) return <span className="thumb-skeleton" aria-hidden />;

  return <img src={url} alt={asset.name} decoding="async" className={clsx("thumb-img", "ready")} />;
}
