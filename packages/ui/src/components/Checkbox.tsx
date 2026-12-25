import { forwardRef, type InputHTMLAttributes } from "react";

type NativeProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

export const Checkbox = forwardRef<HTMLInputElement, NativeProps>((props, ref) => (
  <input ref={ref} type="checkbox" {...props} />
));
Checkbox.displayName = "Checkbox";
