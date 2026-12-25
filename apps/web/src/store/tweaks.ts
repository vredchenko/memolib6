import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Themes are complete looks selected as a whole, not composite traits (#63).
 *  `base` is the always-on foundation; `engineering`/`library` are optional
 *  layers that override base tokens. See packages/webui/src/styles/tokens.css. */
export type Theme = "base" | "engineering" | "library";
export type TagColorStrategy = "max-distance" | "random";

export const THEME_LABELS: Record<Theme, string> = {
  base: "Default",
  engineering: "Engineering",
  library: "Library",
};

/** CodeMirror behaviour toggles. memolib ships a single editor (ADR-022, #118),
 *  so these are flat — no per-editor namespacing. */
export interface EditorBehaviour {
  wrap: boolean;
  lineNumbers: boolean;
  autoPair: boolean;
}

interface TweaksState {
  theme: Theme;
  sidebarWidth: number;
  listWidth: number;
  editorFontSize: number;
  editor: EditorBehaviour;
  defaultFolderId: string | null;
  tagColorStrategy: TagColorStrategy;
}

interface TweaksActions {
  set: <K extends keyof TweaksState>(key: K, value: TweaksState[K]) => void;
  setEditorBehaviour: <K extends keyof EditorBehaviour>(key: K, value: EditorBehaviour[K]) => void;
  reset: () => void;
}

const BEHAVIOUR_DEFAULT: EditorBehaviour = {
  wrap: true,
  lineNumbers: false,
  autoPair: true,
};

const DEFAULTS: TweaksState = {
  theme: "base",
  sidebarWidth: 260,
  listWidth: 320,
  editorFontSize: 13,
  editor: { ...BEHAVIOUR_DEFAULT },
  defaultFolderId: null,
  tagColorStrategy: "max-distance",
};

export const useTweaksStore = create<TweaksState & TweaksActions>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (key, value) => set({ [key]: value } as Partial<TweaksState>),
      setEditorBehaviour: (key, value) =>
        set((state) => ({ editor: { ...state.editor, [key]: value } })),
      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: "memolib.tweaks",
      version: 7,
      // v1 → v2: tagColorStrategy renamed "least-used" → "max-distance" (#39).
      // v2 → v3: fontPair recast onto data-type presets; snippets added (#63).
      // v3 → v4: the per-trait appearance knobs (accent/density/fontPair/
      //          snippets) are replaced by a single `theme` (#63). Drop the
      //          old keys; default new installs to base.
      // v4 → v5: flat behaviour toggles (lineNumbers/wrap/tabSpaces/spellCheck/
      //          autoPair) become a per-editor `editors` map. Seed from the old
      //          flat values; drop tabSpaces (unwired).
      // v5 → v6: spell-check removed from memos — drop the dead per-editor key.
      // v6 → v7: Monaco + the build-flag editor matrix removed (ADR-022, #118).
      //          CodeMirror is the only editor: collapse the per-editor `editors`
      //          map back to a flat `editor`, and drop `editorImpl`.
      migrate: (state, version) => {
        if (!state || typeof state !== "object") return state as TweaksState;
        const s = state as Record<string, unknown>;
        if (version < 2 && s.tagColorStrategy === "least-used") {
          s.tagColorStrategy = "max-distance";
        }
        if (version < 4) {
          s.theme = "base";
          s.accent = undefined;
          s.density = undefined;
          s.fontPair = undefined;
          s.snippets = undefined;
        }
        if (version < 5) {
          const carried: EditorBehaviour = {
            wrap: s.wrap === undefined ? true : !!s.wrap,
            lineNumbers: !!s.lineNumbers,
            autoPair: s.autoPair === undefined ? true : !!s.autoPair,
          };
          s.editors = { codemirror: { ...carried } };
          s.lineNumbers = undefined;
          s.wrap = undefined;
          s.tabSpaces = undefined;
          s.spellCheck = undefined;
          s.autoPair = undefined;
        }
        if (version < 7) {
          // Carry CodeMirror's behaviour out of the old per-editor map (falling
          // back to defaults), then drop the matrix keys.
          const editors = s.editors as Record<string, Partial<EditorBehaviour>> | undefined;
          const cm = editors?.codemirror ?? {};
          s.editor = {
            wrap: cm.wrap === undefined ? BEHAVIOUR_DEFAULT.wrap : !!cm.wrap,
            lineNumbers: !!cm.lineNumbers,
            autoPair: cm.autoPair === undefined ? BEHAVIOUR_DEFAULT.autoPair : !!cm.autoPair,
          };
          s.editors = undefined;
          s.editorImpl = undefined;
        }
        return state as TweaksState;
      },
    },
  ),
);
