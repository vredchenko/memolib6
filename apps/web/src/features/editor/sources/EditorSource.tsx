import { lazy, Suspense } from "react";
import { useTweaksStore } from "../../../store/tweaks";
import type { EditorSourceProps } from "./types";

// CodeMirror is memolib's one and only editor (ADR-022, #118). It's lazy-loaded
// so its chunk stays out of the initial entry, not because it's optional.
const CodeMirror = lazy(() => import("./CodeMirrorSource"));

export function EditorSource(props: EditorSourceProps) {
  const b = useTweaksStore((s) => s.editor);
  return (
    <Suspense fallback={<div className="editor-source-loading">Loading editor…</div>}>
      <CodeMirror {...props} wrap={b.wrap} lineNumbers={b.lineNumbers} autoPair={b.autoPair} />
    </Suspense>
  );
}
