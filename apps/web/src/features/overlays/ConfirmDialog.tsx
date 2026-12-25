import { ConfirmPopover } from "@memolib6/ui";
import { useUiStore } from "../../store/ui";

/**
 * Store-connected confirm surface. Renders the non-modal `ConfirmPopover` (#92)
 * from the single `confirm` request the `ask()` action sets. Name kept for the
 * Shell mount point; it is no longer a dialog.
 */
export function ConfirmDialog() {
  const c = useUiStore((s) => s.confirm);
  const close = useUiStore((s) => s.closeConfirm);
  if (!c) return null;
  return (
    <ConfirmPopover
      title={c.title}
      body={c.body}
      danger={c.danger}
      confirmLabel={c.confirmLabel}
      anchor={c.anchor}
      onConfirm={() => {
        c.onConfirm();
        close();
      }}
      onCancel={close}
    />
  );
}
