import { Chip } from "@memolib6/ui";
import { useEffect, useRef, useState } from "react";
import type { Tag } from "../../api/types";

interface Props {
  allTags: Tag[];
  excludeIds: string[];
  onAdd: (name: string) => void;
}

export function TagAdder({ allTags, excludeIds, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const suggestions = allTags
    .filter((t) => !excludeIds.includes(t.id))
    .filter((t) => t.name.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 5);

  const submit = (name: string) => {
    const v = name.trim();
    if (v) onAdd(v);
    setQ("");
    setOpen(false);
  };

  if (!open) {
    return (
      <button className="editor-add-tag" onClick={() => setOpen(true)}>
        + tag
      </button>
    );
  }

  return (
    <div className="tag-adder">
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            const exact = suggestions[0];
            submit(exact?.name ?? q);
          } else if (e.key === "Escape") {
            setQ("");
            setOpen(false);
          }
        }}
        onBlur={() => setTimeout(() => setOpen(false), 100)}
        placeholder="Add tag…"
      />
      {q && suggestions.length > 0 && (
        <div className="tag-adder-list">
          {suggestions.map((t) => (
            <button key={t.id} className="tag-adder-item" onMouseDown={() => submit(t.name)}>
              <Chip color={t.color}>{t.name}</Chip>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
