import { File, FileText, Image, type LucideIcon } from "lucide-react";
import type { Asset } from "../api/types";

/**
 * Shared asset classification — extension → coarse category, plus the icon and
 * labels used wherever assets are listed (the All-attachments view and the
 * memo-editor attachments pane, #110). One source of truth so the two surfaces
 * never drift on what counts as an image / document / data file.
 */
export type AssetCategory = "all" | "images" | "documents" | "data" | "other";

export const IMG_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg"]);
export const DOC_EXT = new Set(["pdf", "doc", "docx", "txt", "md", "rtf", "odt"]);
export const DATA_EXT = new Set(["csv", "json", "xlsx", "xls", "tsv", "yaml", "yml"]);

export function classify(a: Asset): AssetCategory {
  if (IMG_EXT.has(a.ext)) return "images";
  if (DOC_EXT.has(a.ext)) return "documents";
  if (DATA_EXT.has(a.ext)) return "data";
  return "other";
}

export function isImage(a: Asset): boolean {
  return IMG_EXT.has(a.ext);
}

export function iconFor(a: Asset): LucideIcon {
  if (IMG_EXT.has(a.ext)) return Image;
  if (DOC_EXT.has(a.ext)) return FileText;
  return File;
}

export const CATEGORY_LABELS: Record<AssetCategory, string> = {
  all: "All",
  images: "Images",
  documents: "Documents",
  data: "Data",
  other: "Other",
};
