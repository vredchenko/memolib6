import { Toast } from "@memolib6/ui";
import { useUiStore } from "../../store/ui";

export function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  if (toasts.length === 0) return null;
  return (
    <div className="toast-wrap">
      {toasts.map((t) => (
        <Toast
          key={t.id}
          msg={t.msg}
          {...(t.kind ? { kind: t.kind } : {})}
          onDismiss={() => dismiss(t.id)}
        />
      ))}
    </div>
  );
}
