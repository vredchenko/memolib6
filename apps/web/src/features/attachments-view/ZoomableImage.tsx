import { IconButton } from "@memolib6/ui";
import { Maximize2, Minus, Plus, Scan } from "lucide-react";
import { type PointerEvent, useRef, useState, type WheelEvent } from "react";

const MIN = 0.1;
const MAX = 12;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

interface Transform {
  scale: number;
  tx: number;
  ty: number;
}
const FIT: Transform = { scale: 1, tx: 0, ty: 0 };

interface Props {
  src: string;
  alt: string;
  /** Reports the image's intrinsic pixel size once loaded. */
  onNaturalSize?: (w: number, h: number) => void;
}

/**
 * Bespoke pan/zoom image viewer (issue #78), no third-party dep. Wheel zooms
 * about the cursor, drag pans, double-click toggles fit ↔ 1:1 (native pixels),
 * controls for explicit zoom. `scale: 1` = CSS-fitted; "1:1" jumps to native
 * resolution so an oversized image can be panned like a viewport over a map.
 */
export function ZoomableImage({ src, alt, onNaturalSize }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  // Base (scale-1) displayed size, captured on load — transforms don't affect
  // offset*, so this is the un-zoomed fitted size we measure 1:1 against.
  const baseRef = useRef<{ w: number; nat: number } | null>(null);
  const [t, setT] = useState<Transform>(FIT);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const oneToOneScale = () => {
    const b = baseRef.current;
    return b && b.w > 0 ? b.nat / b.w : 1;
  };

  const zoomAbout = (factor: number, cx = 0, cy = 0) =>
    setT((s) => {
      const scale = clamp(s.scale * factor);
      const k = scale / s.scale;
      // Keep the point under (cx,cy) — measured from the viewport centre — fixed.
      return { scale, tx: cx * (1 - k) + k * s.tx, ty: cy * (1 - k) + k * s.ty };
    });

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX - r.left - r.width / 2;
    const cy = e.clientY - r.top - r.height / 2;
    zoomAbout(e.deltaY < 0 ? 1.15 : 1 / 1.15, cx, cy);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, tx: t.tx, ty: t.ty };
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const d = drag.current;
    setT((s) => ({ ...s, tx: d.tx + (e.clientX - d.x), ty: d.ty + (e.clientY - d.y) }));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    drag.current = null;
    setDragging(false);
  };

  const toggleFitOneToOne = () =>
    setT((s) =>
      s.scale === 1 && s.tx === 0 && s.ty === 0 ? { scale: oneToOneScale(), tx: 0, ty: 0 } : FIT,
    );

  return (
    <div className="zoom-stage">
      <div
        className="zoom-viewport"
        style={{ cursor: dragging ? "grabbing" : "grab" }}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={toggleFitOneToOne}
      >
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={false}
          style={{
            transform: `translate(${t.tx}px, ${t.ty}px) scale(${t.scale})`,
            transition: drag.current ? "none" : "transform 0.08s",
          }}
          onLoad={(e) => {
            const el = e.currentTarget;
            baseRef.current = { w: el.offsetWidth, nat: el.naturalWidth };
            onNaturalSize?.(el.naturalWidth, el.naturalHeight);
          }}
        />
      </div>
      <div className="zoom-controls">
        <IconButton tooltip="Zoom out" onClick={() => zoomAbout(1 / 1.3)}>
          <Minus size={14} />
        </IconButton>
        <span className="zoom-pct">{Math.round(t.scale * 100)}%</span>
        <IconButton tooltip="Zoom in" onClick={() => zoomAbout(1.3)}>
          <Plus size={14} />
        </IconButton>
        <IconButton tooltip="Fit" onClick={() => setT(FIT)}>
          <Maximize2 size={14} />
        </IconButton>
        <IconButton
          tooltip="Actual size (1:1)"
          onClick={() => setT({ scale: oneToOneScale(), tx: 0, ty: 0 })}
        >
          <Scan size={14} />
        </IconButton>
      </div>
    </div>
  );
}
