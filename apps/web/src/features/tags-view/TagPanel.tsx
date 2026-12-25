import { Button, Chip, Input, Panel } from "@memolib6/ui";
import { useEffect, useState } from "react";
import { api, useTags } from "../../api/client";
import type { TagColor } from "../../api/types";
import { hueBarGradient, pickNewTagColor, tagColorFromHue } from "../../lib/tag-color";
import { useTweaksStore } from "../../store/tweaks";
import { useUiStore } from "../../store/ui";

const HUE_BAR = hueBarGradient();

/**
 * Tag create/edit form, rendered in a non-modal side `Panel` (#92). Logic and
 * store wiring (`tagModal` request, `openTagModal`/`closeTagModal`) are unchanged
 * from the old TagModal — only the surface changed from a blocking Modal.
 */
export function TagPanel() {
  const req = useUiStore((s) => s.tagModal);
  const close = useUiStore((s) => s.closeTagModal);
  const toast = useUiStore((s) => s.toast);
  const tags = useTags();
  const tagColorStrategy = useTweaksStore((s) => s.tagColorStrategy);

  const editing = req?.mode === "edit" ? tags.find((t) => t.id === req.tagId) : undefined;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<TagColor>(() => tagColorFromHue(220));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!req) return;
    if (req.mode === "edit" && editing) {
      setName(editing.name);
      setDescription(editing.description);
      setColor(editing.color);
    } else {
      setName("");
      setDescription("");
      setColor(pickNewTagColor(tags, tagColorStrategy));
    }
    setBusy(false);
  }, [req, editing, tags, tagColorStrategy]);

  const isEdit = req?.mode === "edit";
  const trimmedName = name.trim();
  const canSave = trimmedName.length > 0 && !busy;
  const isSystemTag = isEdit && Boolean(editing?.system);

  const submit = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      if (isEdit && editing) {
        await api.tags.update(editing.id, {
          name: trimmedName,
          description,
          color,
        });
      } else {
        await api.tags.create({ name: trimmedName, description, color });
      }
      close();
    } catch (err) {
      toast((err as Error).message, "error");
      setBusy(false);
    }
  };

  return (
    <Panel
      open={Boolean(req)}
      onClose={close}
      title={isEdit ? "Edit tag" : "New tag"}
      footer={
        <>
          <Button type="button" onClick={close}>
            Cancel
          </Button>
          <Button type="button" variant="primary" disabled={!canSave} onClick={() => void submit()}>
            {isEdit ? "Save" : "Create"}
          </Button>
        </>
      }
    >
      {isSystemTag && (
        <p className="muted tag-form-note">System tag — name and color are locked.</p>
      )}

      <form
        className="tag-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="field">
          <label className="label" htmlFor="tag-form-name">
            Name
          </label>
          <Input
            id="tag-form-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. inbox"
            disabled={isSystemTag}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="tag-form-description">
            Description
          </label>
          <textarea
            id="tag-form-description"
            className="textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional. What does this tag mean?"
            rows={3}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="tag-form-hue">
            Color
          </label>
          <div className="tag-color-picker">
            <Chip className="preview" color={color}>
              {trimmedName || "preview"}
            </Chip>
            <input
              id="tag-form-hue"
              type="range"
              className="hue-slider"
              min={0}
              max={359}
              step={1}
              value={Math.round(color.h)}
              style={{ background: HUE_BAR }}
              onChange={(e) => setColor(tagColorFromHue(Number(e.target.value)))}
              disabled={isSystemTag}
              aria-label="Hue"
            />
          </div>
        </div>
        {/* Submit on Enter without a visible button inside the form body. */}
        <button type="submit" hidden disabled={!canSave} />
      </form>
    </Panel>
  );
}
