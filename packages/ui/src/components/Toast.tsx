import clsx from "clsx";

interface Props {
  msg: string;
  kind?: "info" | "error";
  onDismiss?: () => void;
}

export function Toast({ msg, kind = "info", onDismiss }: Props) {
  return (
    <button
      type="button"
      className={clsx("m6-toast", kind === "error" && "error")}
      onClick={onDismiss}
    >
      {msg}
    </button>
  );
}
