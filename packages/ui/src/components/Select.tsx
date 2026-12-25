import clsx from "clsx";
import { forwardRef, type SelectHTMLAttributes } from "react";

type NativeProps = SelectHTMLAttributes<HTMLSelectElement>;

/** The browser's own select, in the theme's colours. */
export const Select = forwardRef<HTMLSelectElement, NativeProps>(({ className, ...rest }, ref) => (
  <select ref={ref} className={clsx("m6-select", className)} {...rest} />
));
Select.displayName = "Select";
