import clsx from "clsx";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { IconButton } from "./IconButton";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Header title. A11y name is derived from it when it is a plain string. */
  title: ReactNode;
  /** Extra controls in the header, rendered before the close button. */
  headerActions?: ReactNode | undefined;
  /** Sticky footer (e.g. form actions). */
  footer?: ReactNode | undefined;
  /** Panel width in px (default 380). */
  width?: number | undefined;
  className?: string | undefined;
  children: ReactNode;
}

/**
 * Non-modal side panel. Docks to the right between the
 * titlebar and statusbar, slides in, and does NOT trap focus or block the page —
 * the rest of the UI stays interactive. It deliberately does NOT dismiss on
 * outside-click (so a half-filled form isn't lost, and an asset detail can swap
 * as you click thumbnails); close via the header X or Escape.
 *
 * Esc is bound in the BUBBLE phase so a `ConfirmPopover` stacked on top
 * (capture-phase + stopPropagation) cancels first without also closing the panel.
 */
export function Panel({
  open,
  onClose,
  title,
  headerActions,
  footer,
  width = 380,
  className,
  children,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className={clsx("m6-panel", className)}
      style={{ width }}
      role="dialog"
      aria-label={typeof title === "string" ? title : undefined}
    >
      <div className="m6-panel-head">
        <div className="m6-panel-title">{title}</div>
        <div className="m6-panel-head-actions">
          {headerActions}
          <IconButton tooltip="Close (Esc)" onClick={onClose}>
            <X size={16} strokeWidth={1.6} />
          </IconButton>
        </div>
      </div>
      <div className="m6-panel-body">{children}</div>
      {footer && <div className="m6-panel-foot">{footer}</div>}
    </div>
  );
}
