import clsx from "clsx";
import type { MouseEventHandler, ReactNode } from "react";
import { Tooltip } from "./Tooltip";

interface Props {
  /** Hover/focus tooltip. Also the a11y name. */
  tooltip?: string;
  ariaLabel?: string;
  active?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  children: ReactNode;
}

export function TitlebarButton({ tooltip, ariaLabel, active, onClick, children }: Props) {
  const btn = (
    <button
      type="button"
      className={clsx("m6-tb-btn", active && "active")}
      aria-label={ariaLabel ?? tooltip}
      onClick={onClick}
    >
      {children}
    </button>
  );

  return tooltip ? <Tooltip label={tooltip}>{btn}</Tooltip> : btn;
}
