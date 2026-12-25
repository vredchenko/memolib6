import clsx from "clsx";
import { forwardRef, type InputHTMLAttributes } from "react";

type NativeProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

interface Props extends NativeProps {
  type?: "text" | "search" | "url" | "email" | "number" | "tel" | "password";
}

export const Input = forwardRef<HTMLInputElement, Props>(
  ({ className, type = "text", ...rest }, ref) => (
    <input ref={ref} type={type} className={clsx("m6-input", className)} {...rest} />
  ),
);
Input.displayName = "Input";
