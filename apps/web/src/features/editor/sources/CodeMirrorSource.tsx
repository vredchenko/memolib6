import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import CodeMirror from "@uiw/react-codemirror";
import { useMemo } from "react";
import type { EditorSourceProps } from "./types";

/**
 * Theme: lean into memolib's design tokens via CSS variables. The selectors
 * are scoped to .cm-editor so this doesn't leak into the rest of the app.
 */
const theme = EditorView.theme({
  "&": {
    height: "100%",
    fontFamily: "var(--font-mono)",
    fontSize: "var(--editor-fs)",
    color: "var(--text)",
    backgroundColor: "var(--bg)",
  },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "1.65",
    padding: "16px 48px 80px",
  },
  ".cm-content": { caretColor: "var(--text)" },
  ".cm-focused": { outline: "none" },
  ".cm-line": { padding: "0" },
});

/**
 * Token-driven highlight style (#77). Replaces basicSetup's `defaultHighlightStyle`
 * (whose colours are hardcoded for light backgrounds — the #68 root cause) with
 * one whose every colour is a `var(--syntax-*)` reference. The style emits the
 * same generated class regardless of theme; the colours resolve through the
 * editor token contract (design.css `:root`), so highlighting follows
 * `data-theme` with zero per-theme JS. Pair with `syntaxHighlighting: false` in
 * basicSetup so this is the only highlighter active.
 */
const mdHighlight = HighlightStyle.define([
  { tag: t.heading, color: "var(--syntax-heading)", fontWeight: "600" },
  { tag: t.strong, color: "var(--syntax-strong)", fontWeight: "600" },
  { tag: t.emphasis, color: "var(--syntax-emphasis)", fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "var(--syntax-link)" },
  { tag: t.monospace, color: "var(--syntax-code)" }, // inline code & code text
  // markdown structure marks: #, *, `, -, >, list bullets, --- rules
  { tag: [t.processingInstruction, t.meta, t.contentSeparator], color: "var(--syntax-meta)" },
  { tag: t.list, color: "var(--syntax-meta)" },
  { tag: t.quote, color: "var(--syntax-code)" },
  // nested fenced-code tokens (apply only when a nested language is loaded)
  { tag: t.keyword, color: "var(--syntax-keyword)" },
  { tag: t.string, color: "var(--syntax-string)" },
  { tag: t.comment, color: "var(--syntax-comment)", fontStyle: "italic" },
  { tag: [t.number, t.bool, t.atom], color: "var(--syntax-keyword)" },
]);

// Line numbers off (the default) → hide the gutter entirely. On → tint it with
// design tokens so it doesn't fall back to @uiw's hardcoded light styling (#53).
const hideGutters = EditorView.theme({ ".cm-gutters": { display: "none" } });
const gutterTheme = EditorView.theme({
  ".cm-gutters": {
    backgroundColor: "var(--bg)",
    color: "var(--text-2)",
    border: "none",
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 8px 0 16px" },
});

export default function CodeMirrorSource({
  value,
  onChange,
  onBlur,
  wrap,
  lineNumbers,
  autoPair,
}: EditorSourceProps) {
  const extensions = useMemo(() => {
    const ext = [
      markdown(),
      syntaxHighlighting(mdHighlight),
      theme,
      lineNumbers ? gutterTheme : hideGutters,
      // Spell-check is intentionally off for memos and not user-configurable.
      EditorView.contentAttributes.of({ spellcheck: "false" }),
    ];
    if (wrap) ext.push(EditorView.lineWrapping);
    return ext;
  }, [wrap, lineNumbers]);
  return (
    <CodeMirror
      value={value}
      height="100%"
      // theme="none" drops @uiw's built-in light theme, whose only rule is
      // `& { backgroundColor: #fff }`. That hardcoded white background made the
      // editor unreadable under dark themes (e.g. Engineering: near-white text
      // on the forced white bg — #68). With "none", the editor is styled solely
      // by our CSS-var `theme` extension below (bg=var(--bg), text=var(--text)),
      // so it adapts to whatever `data-theme` is active.
      theme="none"
      basicSetup={{
        lineNumbers: !!lineNumbers,
        foldGutter: false,
        highlightActiveLine: false,
        highlightActiveLineGutter: false,
        dropCursor: true,
        indentOnInput: true,
        bracketMatching: true,
        autocompletion: false,
        closeBrackets: !!autoPair,
        // Drop defaultHighlightStyle (hardcoded light-mode token colours, #68);
        // our token-driven mdHighlight is the only highlighter (#77).
        syntaxHighlighting: false,
      }}
      extensions={extensions}
      onChange={onChange}
      onBlur={onBlur}
      style={{ height: "100%", width: "100%" }}
    />
  );
}
