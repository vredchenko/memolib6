import type { ReactNode } from "react";

export function Kbd({ children }: { children: ReactNode }) {
  return <span className="m6-kbd">{children}</span>;
}
