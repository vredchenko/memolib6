import { Dialog, Popover } from "radix-ui";
import { useRef } from "react";
import { Button } from "./Button";

interface Props {
  title: string;
  body: string;
  danger?: boolean | undefined;
  confirmLabel?: string | undefined;
  /** Element to anchor to. Without one the card is centred. */
  anchor?: HTMLElement | null | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * A non-modal confirmation. It does not block the page and has no backdrop;
 * a click elsewhere or Escape cancels. The caller shows it by mounting it.
 *
 * Anchored to an element it is a Radix popover; with no anchor it is a Radix
 * non-modal dialog, centred. Either way focus moves to Cancel when it opens,
 * so Enter never confirms by accident, and Tab reaches the confirm button.
 */
export function ConfirmPopover({
  title,
  body,
  danger,
  confirmLabel,
  anchor,
  onConfirm,
  onCancel,
}: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const anchorRef = useRef<HTMLElement | null>(anchor ?? null);
  anchorRef.current = anchor ?? null;

  const onOpenChange = (open: boolean) => {
    if (!open) onCancel();
  };
  const layerProps = {
    role: "alertdialog",
    onOpenAutoFocus: (e: Event) => {
      e.preventDefault();
      cancelRef.current?.focus();
    },
    // Escape is ours alone: a panel or editor underneath must not act on it.
    onEscapeKeyDown: (e: KeyboardEvent) => e.stopPropagation(),
  } as const;

  const actions = (
    <div className="m6-confirm-actions">
      <Button ref={cancelRef} onClick={onCancel}>
        Cancel
      </Button>
      <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
        {confirmLabel ?? (danger ? "Delete" : "Confirm")}
      </Button>
    </div>
  );

  if (anchor) {
    return (
      <Popover.Root open onOpenChange={onOpenChange}>
        <Popover.Anchor virtualRef={anchorRef as React.RefObject<HTMLElement>} />
        <Popover.Portal>
          <Popover.Content
            className="m6-confirm"
            side="bottom"
            align="end"
            sideOffset={6}
            collisionPadding={8}
            aria-label={title}
            {...layerProps}
          >
            <h3>{title}</h3>
            <p>{body}</p>
            {actions}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  return (
    <Dialog.Root open modal={false} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content className="m6-confirm is-centered" {...layerProps}>
          <Dialog.Title asChild>
            <h3>{title}</h3>
          </Dialog.Title>
          <Dialog.Description asChild>
            <p>{body}</p>
          </Dialog.Description>
          {actions}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
