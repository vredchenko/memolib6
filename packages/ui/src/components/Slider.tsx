import { forwardRef, type InputHTMLAttributes } from "react";

type NativeProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

export const Slider = forwardRef<HTMLInputElement, NativeProps>((props, ref) => (
  <input ref={ref} type="range" {...props} />
));
Slider.displayName = "Slider";
