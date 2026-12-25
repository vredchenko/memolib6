import clsx from "clsx";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";

export interface MenuItem {
  label?: string;
  onSelect?: () => void;
  danger?: boolean;
  separator?: boolean;
  disabled?: boolean;
}

interface Props {
  /** Viewport position of the menu's top-left corner. */
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
}

/**
 * A menu opened at a point: a context menu, or a menu dropped from a button.
 * The caller decides when it is open by mounting it, and unmounts it in
 * `onClose`.
 *
 * Radix supplies arrow-key movement, Home and End, type-ahead, Escape, and the
 * menu roles. It expects a trigger element, so an invisible zero-size anchor
 * is placed at the point and the menu is positioned against that.
 */
export function Menu({ x, y, items, onClose }: Props) {
  // Whatever had focus when the menu opened gets it back when the menu closes.
  const [opener] = useState(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );

  return (
    <DropdownMenu.Root
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DropdownMenu.Trigger asChild>
        <span className="m6-menu-anchor" style={{ left: x, top: y }} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="m6-menu"
          side="bottom"
          align="start"
          sideOffset={0}
          collisionPadding={8}
          onContextMenu={(e) => e.preventDefault()}
          // Escape closes the menu and nothing else: whatever is underneath
          // (a page, a panel) must not also act on it.
          onEscapeKeyDown={(e) => e.stopPropagation()}
          onCloseAutoFocus={(e) => {
            // Radix would focus the invisible anchor. Return focus to the
            // opener, unless something opened by a menu item has taken it.
            e.preventDefault();
            const active = document.activeElement;
            if (!active || active === document.body) opener?.focus();
          }}
        >
          {items.map((it, i) => {
            if (it.separator) {
              return <DropdownMenu.Separator key={`sep-${i}`} className="m6-menu-sep" />;
            }
            return (
              <DropdownMenu.Item
                key={`item-${i}`}
                className={clsx("m6-menu-item", { danger: it.danger })}
                disabled={it.disabled ?? false}
                onSelect={() => it.onSelect?.()}
              >
                {it.label}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
