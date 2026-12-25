import clsx from "clsx";
import type { MouseEventHandler, ReactNode } from "react";
import { Tooltip } from "./Tooltip";

type Tone = "default" | "danger" | "active";

interface Props {
  tone?: Tone;
  /** Hover/focus tooltip. Also the a11y name. */
  tooltip?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  children: ReactNode;
}

export function IconButton({
  tone = "default",
  tooltip,
  ariaLabel,
  disabled,
  className,
  onClick,
  children,
}: Props) {
  const btn = (
    <button
      type="button"
      aria-label={ariaLabel ?? tooltip}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "m6-icon-btn",
        tone === "danger" && "danger",
        tone === "active" && "active",
        className,
      )}
    >
      {children}
    </button>
  );

  return tooltip ? <Tooltip label={tooltip}>{btn}</Tooltip> : btn;
}
