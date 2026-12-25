import { Tooltip as RadixTooltip } from "radix-ui";
import type { ReactElement, ReactNode } from "react";

type Placement = "top" | "bottom" | "left" | "right";

interface Props {
  /** Tooltip text. When empty, the child is rendered untouched. */
  label?: ReactNode;
  /** Preferred side. Flips near a viewport edge. */
  placement?: Placement;
  /** Hover delay in ms. Keyboard focus opens it at once. */
  delay?: number;
  /** The element described. It must accept a ref and spread its props. */
  children: ReactElement;
}

/**
 * Shares one hover delay between all tooltips below it, so moving from one
 * control to the next shows the second tooltip without waiting again. Every
 * `Tooltip` needs one of these above it; mount it once at the root.
 */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <RadixTooltip.Provider delayDuration={400} skipDelayDuration={300}>
      {children}
    </RadixTooltip.Provider>
  );
}

/**
 * A short label shown on hover and on keyboard focus. Radix supplies the
 * placement, the triggers, Escape to dismiss and `aria-describedby`; the
 * surface is `.m6-tooltip`.
 */
export function Tooltip({ label, placement = "top", delay, children }: Props) {
  if (label === undefined || label === null || label === "") return children;

  return (
    <RadixTooltip.Root {...(delay === undefined ? {} : { delayDuration: delay })}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          className="m6-tooltip"
          side={placement}
          sideOffset={6}
          collisionPadding={8}
        >
          {label}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}
