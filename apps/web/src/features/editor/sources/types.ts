export interface EditorSourceProps {
  value: string;
  onChange: (next: string) => void;
  onBlur?: () => void;
  // CodeMirror behaviour toggles, injected by EditorSource from tweaks.
  wrap?: boolean;
  lineNumbers?: boolean;
  autoPair?: boolean;
}
