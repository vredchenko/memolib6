import { Menu } from "@memolib6/ui";
import { useUiStore } from "../../store/ui";

export function ContextMenu() {
  const menu = useUiStore((s) => s.ctxMenu);
  const close = useUiStore((s) => s.closeCtxMenu);
  if (!menu) return null;
  return <Menu x={menu.x} y={menu.y} items={menu.items} onClose={close} />;
}
