import clsx from "clsx";
import { X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

/** A colour in oklch: lightness, chroma and hue of the chip's background. */
export interface ChipColor {
  l: number;
  c: number;
  h: number;
}

/** Lightness and chroma of a coloured chip's text, at the background's hue. */
export const CHIP_FG_L = 0.45;
export const CHIP_FG_C = 0.15;

/** Background colour of a chip, as a CSS oklch string. */
export function chipBg(color: ChipColor): string {
  return `oklch(${color.l} ${color.c} ${color.h})`;
}

/**
 * Text colour of a chip: same hue, darker, more saturated. A background near
 * L=0.94 against text at L=0.45 gives at least 4.5:1 contrast for every hue,
 * so no colour needs checking on its own. A neutral chip (c=0) stays grey.
 */
export function chipFg(color: ChipColor): string {
  return `oklch(${CHIP_FG_L} ${color.c === 0 ? 0 : CHIP_FG_C} ${color.h})`;
}

/** Shade for an icon beside the chip: between the background and the text. */
export function chipIcon(color: ChipColor): string {
  return `oklch(0.55 ${color.c === 0 ? 0 : 0.13} ${color.h})`;
}

/** Inline custom properties that colour a chip, or anything styled like one. */
export function chipColorVars(color: ChipColor): CSSProperties {
  return {
    "--tag-bg": chipBg(color),
    "--tag-fg": chipFg(color),
    "--tag-icon": chipIcon(color),
  } as CSSProperties;
}

interface Props {
  color?: ChipColor | undefined;
  onDismiss?: (() => void) | undefined;
  /** Accessible name of the remove button. */
  dismissLabel?: string | undefined;
  /** Renders the body as a link to this URL, opened in a new tab. */
  href?: string | undefined;
  className?: string | undefined;
  title?: string | undefined;
  onDoubleClick?: (() => void) | undefined;
  children: ReactNode;
}

export function Chip({
  color,
  onDismiss,
  dismissLabel = "Remove",
  href,
  className,
  title,
  onDoubleClick,
  children,
}: Props) {
  const body = href ? (
    <a
      className="m6-chip-link"
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={title}
    >
      {children}
    </a>
  ) : (
    children
  );
  return (
    <span
      className={clsx("m6-chip", className)}
      style={color ? chipColorVars(color) : undefined}
      title={title}
      onDoubleClick={onDoubleClick}
    >
      {body}
      {onDismiss && (
        <button type="button" className="m6-chip-x" onClick={onDismiss} aria-label={dismissLabel}>
          <X size={10} strokeWidth={2} />
        </button>
      )}
    </span>
  );
}
