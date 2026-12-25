import clsx from "clsx";
import type { MouseEventHandler, ReactNode, Ref } from "react";
import { Tooltip } from "./Tooltip";

type Variant = "default" | "primary" | "danger";

interface Props {
  variant?: Variant;
  type?: "button" | "submit" | "reset";
  disabled?: boolean | undefined;
  /** Shown on hover and focus. */
  tooltip?: string | undefined;
  className?: string | undefined;
  onClick?: MouseEventHandler<HTMLButtonElement> | undefined;
  ref?: Ref<HTMLButtonElement> | undefined;
  children: ReactNode;
}

export function Button({
  variant = "default",
  type = "button",
  disabled,
  tooltip,
  className,
  onClick,
  ref,
  children,
}: Props) {
  const btn = (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={clsx("m6-btn", variant !== "default" && variant, className)}
    >
      {children}
    </button>
  );

  return tooltip ? <Tooltip label={tooltip}>{btn}</Tooltip> : btn;
}
