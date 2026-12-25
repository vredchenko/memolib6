import { Chip, IconButton, Kbd, Menu, Tooltip } from "@memolib6/ui";
import { Download, Eye, Folder, Paperclip, Pencil, Pin, Star, Trash2 } from "lucide-react";
import type { DragEvent, MouseEvent } from "react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SYSTEM_IDS } from "@/shared";
import { api, useDirs, useEnsureMemoBody, useMemo_, useRels, useTags } from "../../api/client";
import { useSelectedMemoId } from "../../app/nav";
import { relativeTime } from "../../lib/time";
import { type EditorMode, useUiStore } from "../../store/ui";
import { MemoAttachments } from "./MemoAttachments";
import { EditorSource } from "./sources/EditorSource";
import { TagAdder } from "./TagAdder";

// The markdown preview pane is always bundled (ADR-022, #118); it's lazy only to
// keep react-markdown / remark-gfm / rehype-sanitize out of the initial chunk.
const MarkdownPreview = lazy(() =>
  import("../../lib/markdown").then((m) => ({ default: m.Markdown })),
);

type SaveStatus = { pending: number; lastSavedAt: number | null; error: string | null };

const TEXT_SAVE_DEBOUNCE_MS = 400;

function useDebounced<T>(fn: (value: T) => void, delay: number) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const pendingRef = useRef<{ value: T } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) fnRef.current(pending.value);
  }, []);

  const trigger = useCallback(
    (value: T) => {
      pendingRef.current = { value };
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, delay);
    },
    [flush, delay],
  );

  useEffect(() => () => flush(), [flush]);

  return { trigger, flush };
}

export function EditorPane() {
  const selectedMemoId = useSelectedMemoId();
  const selectMemo = useUiStore((s) => s.selectMemo);
  const editorMode = useUiStore((s) => s.editorMode);
  const setEditorMode = useUiStore((s) => s.setEditorMode);
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>({
    pending: 0,
    lastSavedAt: null,
    error: null,
  });
  const trackSave = useCallback(<T,>(p: Promise<T>): Promise<T> => {
    setSaveStatus((s) => ({ ...s, pending: s.pending + 1, error: null }));
    return p
      .then((v) => {
        setSaveStatus((s) => ({ ...s, pending: s.pending - 1, lastSavedAt: Date.now() }));
        return v;
      })
      .catch((err) => {
        setSaveStatus((s) => ({
          ...s,
          pending: s.pending - 1,
          error: (err as Error).message,
        }));
        throw err;
      });
  }, []);

  const memo = useMemo_(selectedMemoId);
  useEnsureMemoBody(selectedMemoId);
  const dirs = useDirs();
  const tags = useTags();
  const rels = useRels();

  const memoTags = useMemo(
    () =>
      rels
        .filter((r) => r.type === "tagged_as" && r.from === selectedMemoId)
        .map((r) => tags.find((t) => t.id === r.to))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [rels, tags, selectedMemoId],
  );

  const memoAssets = useMemo(() => {
    const all = api.assets.list();
    return rels
      .filter((r) => r.type === "attached" && r.to === selectedMemoId)
      .map((r) => all.find((a) => a.id === r.from))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [rels, selectedMemoId]);

  const isStarred = useMemo(
    () =>
      rels.some(
        (r) =>
          r.type === "tagged_as" && r.from === selectedMemoId && r.to === SYSTEM_IDS.tagStarred,
      ),
    [rels, selectedMemoId],
  );

  const [titleDraft, setTitleDraft] = useState(memo?.title ?? "");
  const [bodyDraft, setBodyDraft] = useState(memo?.body ?? "");
  // Drag-and-drop file attach (#110): depth counter avoids flicker as dragenter/
  // leave fire across child elements; only files (not CodeMirror text drags or
  // in-app draggables) activate the overlay.
  const [dropActive, setDropActive] = useState(false);
  const dragDepthRef = useRef(0);
  // Sync drafts from server state when the selected memo changes — once the
  // user starts typing, the draft owns the input until they navigate away.
  // Hydrate strips bodies, so the body usually arrives slightly after the id
  // sync (via useEnsureMemoBody); we re-sync the body at that point only if
  // the user hasn't typed yet (tracked via userTypedRef).
  const lastSyncedIdRef = useRef<string | null>(null);
  const userTypedRef = useRef(false);
  useEffect(() => {
    if (!memo) return;
    if (lastSyncedIdRef.current !== memo.id) {
      lastSyncedIdRef.current = memo.id;
      userTypedRef.current = false;
      setTitleDraft(memo.title);
      setBodyDraft(memo.body);
      return;
    }
    if (!userTypedRef.current && memo.body !== "") {
      setBodyDraft(memo.body);
    }
  }, [memo]);

  const saveTitle = useDebounced(
    (v: { id: string; title: string }) =>
      void trackSave(api.memos.update(v.id, { title: v.title })),
    TEXT_SAVE_DEBOUNCE_MS,
  );
  const saveBody = useDebounced(
    (v: { id: string; body: string }) => void trackSave(api.memos.update(v.id, { body: v.body })),
    TEXT_SAVE_DEBOUNCE_MS,
  );
  // Flush pending text saves before switching memos. memo?.id is intentional —
  // it triggers the cleanup-on-dep-change so pending drafts for the outgoing
  // memo land before the new one is selected.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see comment above
  useEffect(() => {
    return () => {
      saveTitle.flush();
      saveBody.flush();
    };
  }, [memo?.id, saveTitle, saveBody]);

  if (!memo) {
    return (
      <div className="pane">
        <div className="empty">
          <h3>Pick a note</h3>
          <p>
            Select one from the list or press <Kbd>⌘N</Kbd> to create a new one.
          </p>
        </div>
      </div>
    );
  }

  const dir = dirs.find((d) => d.id === memo.parent);
  const wordCount = bodyDraft.trim() ? bodyDraft.trim().split(/\s+/).length : 0;

  const togglePin = () => {
    void trackSave(api.memos.update(memo.id, { pinned: !memo.pinned }));
  };
  const toggleStar = () => {
    if (isStarred) {
      void trackSave(api.rels.remove("tagged_as", memo.id, SYSTEM_IDS.tagStarred));
    } else {
      void trackSave(api.rels.add("tagged_as", memo.id, SYSTEM_IDS.tagStarred));
    }
  };
  const deleteMemo = (e: MouseEvent<HTMLButtonElement>) =>
    ask({
      title: "Move to Trash?",
      body: `"${memo.title || "Untitled"}" will be moved to the Trash.`,
      confirmLabel: "Move to Trash",
      anchor: e.currentTarget,
      onConfirm: () => {
        api.memos
          .delete(memo.id)
          .then(() => selectMemo(null))
          .catch((err) => toast((err as Error).message, "error"));
      },
    });

  // Upload each file and attach it to this memo; one upload per file.
  const attachFiles = (files: File[]) => {
    for (const f of files) {
      void trackSave(api.assets.create({ file: f, parent: memo.parent, memo: memo.id }));
    }
  };
  const attachFile = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.onchange = () => attachFiles(Array.from(input.files ?? []));
    input.click();
  };

  // Editor-wide file drop. Guarded on the "Files" type so CodeMirror text drags
  // and in-app draggables never trigger the overlay or get swallowed.
  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const onDragEnter = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepthRef.current += 1;
    setDropActive(true);
  };
  const onDragOver = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDropActive(false);
  };
  const onDrop = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setDropActive(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) attachFiles(files);
  };

  const addTag = (name: string) => {
    void trackSave(
      (async () => {
        const existing = tags.find((x) => x.name.toLowerCase() === name.toLowerCase());
        const t = existing ?? (await api.tags.create({ name }));
        await api.rels.add("tagged_as", memo.id, t.id);
      })(),
    );
  };
  const removeTag = (tagId: string) => {
    void trackSave(api.rels.remove("tagged_as", memo.id, tagId));
  };

  return (
    <div
      className="pane editor-drop-host"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="editor-toolbar">
        <IconButton
          tone={memo.pinned ? "active" : "default"}
          tooltip={memo.pinned ? "Unpin" : "Pin"}
          onClick={togglePin}
        >
          <Pin size={14} strokeWidth={1.6} />
        </IconButton>
        <IconButton
          tone={isStarred ? "active" : "default"}
          tooltip={isStarred ? "Unstar" : "Star"}
          onClick={toggleStar}
        >
          <Star size={14} strokeWidth={1.6} />
        </IconButton>
        <IconButton tooltip="Attach file" onClick={attachFile}>
          <Paperclip size={14} strokeWidth={1.6} />
        </IconButton>
        <span className="sep" />
        <ModeToggle mode={editorMode} onChange={setEditorMode} />
        <span className="grow" />
        <SaveIndicator status={saveStatus} />
        <span className="sep" />
        <ExportMenu />
        <span className="sep" />
        <IconButton tone="danger" tooltip="Move to Trash" onClick={deleteMemo}>
          <Trash2 size={14} strokeWidth={1.6} />
        </IconButton>
      </div>

      <div className="editor-title-row">
        <input
          className="editor-title-input"
          value={titleDraft}
          placeholder="Untitled"
          onChange={(e) => {
            setTitleDraft(e.target.value);
            saveTitle.trigger({ id: memo.id, title: e.target.value });
          }}
          onBlur={() => saveTitle.flush()}
        />
        <div className="editor-meta-row">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Folder size={12} strokeWidth={1.6} />
            {dir?.title ?? "—"}
          </span>
          <span className="sep" />
          <span>edited {relativeTime(memo.updatedAt)}</span>
          <span className="sep" />
          <span>
            {wordCount} word{wordCount === 1 ? "" : "s"}
          </span>
        </div>
        <div className="editor-meta-row editor-tags-bar">
          <span className="label">Tags:</span>
          {memoTags.map((t) => (
            <Chip
              key={t.id}
              color={t.color}
              onDismiss={() => removeTag(t.id)}
              {...(t.description ? { title: t.description } : {})}
            >
              {t.name}
            </Chip>
          ))}
          <TagAdder
            allTags={tags.filter((t) => !t.system)}
            excludeIds={memoTags.map((t) => t.id)}
            onAdd={addTag}
          />
        </div>
        {memoAssets.length > 0 && (
          <MemoAttachments memoId={memo.id} assets={memoAssets} onPick={attachFile} />
        )}
      </div>

      <div className="editor-split single">
        {editorMode === "preview" ? (
          <div className="editor-pane">
            <div className="editor-preview">
              <Suspense fallback={<div className="editor-source-loading">Loading preview…</div>}>
                <MarkdownPreview body={bodyDraft} />
              </Suspense>
            </div>
          </div>
        ) : (
          <div className="editor-pane">
            <EditorSource
              value={bodyDraft}
              onChange={(v) => {
                userTypedRef.current = true;
                setBodyDraft(v);
                saveBody.trigger({ id: memo.id, body: v });
              }}
              onBlur={() => saveBody.flush()}
            />
          </div>
        )}
      </div>

      {dropActive && (
        <div className="editor-drop-overlay">
          <div className="editor-drop-card">
            <Paperclip size={28} strokeWidth={1.4} />
            <span>Drop files to attach</span>
          </div>
        </div>
      )}
    </div>
  );
}

function ModeToggle({ mode, onChange }: { mode: EditorMode; onChange: (m: EditorMode) => void }) {
  return (
    <div role="group" aria-label="Editor view" style={{ display: "inline-flex", gap: 2 }}>
      <IconButton
        tone={mode === "edit" ? "active" : "default"}
        tooltip="Edit"
        onClick={() => onChange("edit")}
      >
        <Pencil size={14} strokeWidth={1.6} />
      </IconButton>
      <IconButton
        tone={mode === "preview" ? "active" : "default"}
        tooltip="Preview"
        onClick={() => onChange("preview")}
      >
        <Eye size={14} strokeWidth={1.6} />
      </IconButton>
    </div>
  );
}

// Export/download affordance. The trigger opens a menu listing the planned
// formats — all disabled placeholders for now; wiring is out of scope (#59).
// New formats slot in by appending to EXPORT_FORMATS.
const EXPORT_FORMATS = ["PDF", "Markdown (.md)", "HTML", "ZIP archive"];

function ExportMenu() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  return (
    <>
      <IconButton
        tooltip="Export / download"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ x: r.left, y: r.bottom + 4 });
        }}
      >
        <Download size={14} strokeWidth={1.6} />
      </IconButton>
      {pos && (
        <Menu
          x={pos.x}
          y={pos.y}
          onClose={() => setPos(null)}
          items={[
            { label: "Download as… (coming soon)", disabled: true },
            { separator: true },
            ...EXPORT_FORMATS.map((label) => ({ label, disabled: true })),
          ]}
        />
      )}
    </>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status.error) {
    return (
      <Tooltip label={status.error}>
        <span style={{ color: "var(--danger, oklch(0.6 0.2 25))" }}>Save failed</span>
      </Tooltip>
    );
  }
  if (status.pending > 0) return <span>Saving…</span>;
  if (status.lastSavedAt === null) return <span style={{ color: "var(--text-3)" }}>Saved</span>;
  return <span style={{ color: "var(--text-3)" }}>Saved {relativeTime(status.lastSavedAt)}</span>;
}
