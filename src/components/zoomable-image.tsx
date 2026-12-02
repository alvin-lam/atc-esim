"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SCALE = 8;
/** Past this zoom level, the detailed image is loaded and swapped in. */
const DETAIL_AT = 1.8;
const STEP = 1.6;

type View = { scale: number; x: number; y: number };
const START: View = { scale: 1, x: 0, y: 0 };

/**
 * An image you can zoom and pan: +/− buttons, double-click or double-tap,
 * pinch on touch screens, Ctrl/⌘ + scroll (or a trackpad pinch), and drag.
 * The image is resized rather than scaled with a transform, so the SVG stays sharp.
 * If `detailedSrc` is given, it is fetched in the background the first time the
 * visitor zooms in, and replaces `src` once it has loaded.
 */
/** A country label: its position in the frame, the frame width (to keep it inside), name and status. */
type Tip = { x: number; y: number; w: number; name: string; status: string };
const STATUS_LABEL: Record<string, string> = {
  c: "Covered",
  s: "Covered · small country or territory",
  n: "Not covered",
};
const STATUS_DOT: Record<string, string> = {
  c: "bg-brand",
  s: "bg-accent",
  n: "bg-line",
};

export function ZoomableImage({
  src,
  detailedSrc,
  width,
  height,
  alt,
  interactive = false,
}: {
  src: string;
  detailedSrc?: string;
  width: number;
  height: number;
  alt: string;
  /**
   * For maps: once loaded, the SVG is placed inline so each country can be
   * named on hover (mouse) or tap (touch). Shapes carry data-n (name) and
   * data-s (status). Until then, and without JavaScript, it is a plain image.
   */
  interactive?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(START);
  const [hint, setHint] = useState(false);
  const [shown, setShown] = useState(src);
  const detailRequested = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    dist: number;
    view: View;
    mid: { x: number; y: number };
  } | null>(null);
  const lastTap = useRef(0);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [inline, setInline] = useState<{ src: string; svg: string } | null>(
    null,
  );
  const [tip, setTip] = useState<Tip | null>(null);
  const tapStart = useRef<{ x: number; y: number; at: number } | null>(null);

  // Place the map inline once it is loaded (it is the same cached file as the image).
  useEffect(() => {
    if (!interactive) return;
    let cancelled = false;
    fetch(shown)
      .then((r) =>
        r.ok ? r.text() : Promise.reject(new Error(String(r.status))),
      )
      .then((svg) => {
        if (!cancelled && svg.trimStart().startsWith("<svg"))
          setInline({ src: shown, svg });
      })
      .catch(() => {
        /* keep showing the image */
      });
    return () => {
      cancelled = true;
    };
  }, [interactive, shown]);

  /** The country under a screen point, if any, as a label position inside the frame. */
  const tipAt = (clientX: number, clientY: number): Tip | null => {
    const el = document.elementFromPoint(clientX, clientY)?.closest("[data-n]");
    const name = el?.getAttribute("data-n");
    if (!el || !name || !box.current?.contains(el)) return null;
    const r = box.current.getBoundingClientRect();
    return {
      x: clientX - r.left,
      y: clientY - r.top,
      w: r.width,
      name,
      status: el.getAttribute("data-s") ?? "n",
    };
  };

  /** Keep the image covering the frame. */
  const clamp = useCallback((v: View): View => {
    const w = box.current?.clientWidth ?? 0;
    const h = box.current?.clientHeight ?? 0;
    const scale = Math.min(MAX_SCALE, Math.max(1, v.scale));
    return {
      scale,
      x: Math.min(0, Math.max(w - w * scale, v.x)),
      y: Math.min(0, Math.max(h - h * scale, v.y)),
    };
  }, []);

  /** Zoom to `scale`, keeping the point (cx, cy) in the frame fixed. */
  const zoomAt = useCallback(
    (from: View, scale: number, cx: number, cy: number) => {
      const s = Math.min(MAX_SCALE, Math.max(1, scale));
      const k = s / from.scale;
      return clamp({
        scale: s,
        x: cx - (cx - from.x) * k,
        y: cy - (cy - from.y) * k,
      });
    },
    [clamp],
  );

  const local = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const centre = () => ({
    x: (box.current?.clientWidth ?? 0) / 2,
    y: (box.current?.clientHeight ?? 0) / 2,
  });

  // Wheel zoom needs a non-passive listener. Plain scrolling keeps scrolling the
  // page; Ctrl/⌘ + scroll (and trackpad pinch, which sends ctrlKey) zooms.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey) {
        setHint(true);
        clearTimeout(hintTimer.current);
        hintTimer.current = setTimeout(() => setHint(false), 1500);
        return;
      }
      e.preventDefault();
      const p = local(e);
      setView((v) => zoomAt(v, v.scale * Math.exp(-e.deltaY / 200), p.x, p.y));
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      clearTimeout(hintTimer.current);
    };
  }, [zoomAt]);

  // Load the detailed image once, the first time the visitor zooms in far enough.
  useEffect(() => {
    if (!detailedSrc || detailRequested.current || view.scale < DETAIL_AT)
      return;
    detailRequested.current = true;
    const img = new Image();
    img.onload = () => setShown(detailedSrc);
    img.src = detailedSrc;
  }, [detailedSrc, view.scale]);

  // Keep the view valid when the frame is resized.
  useEffect(() => {
    const onResize = () => setView((v) => clamp(v));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [clamp]);

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    tapStart.current = { x: e.clientX, y: e.clientY, at: Date.now() };
    box.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    gesture.current = null;

    // Double-tap on touch screens zooms in.
    if (e.pointerType !== "mouse" && pointers.current.size === 1) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        const p = local(e);
        setView((v) => zoomAt(v, v.scale * 2, p.x, p.y));
        lastTap.current = 0;
      } else lastTap.current = now;
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      // A mouse moving over the map (not dragging): name the country under it.
      if (interactive && e.pointerType === "mouse")
        setTip(tipAt(e.clientX, e.clientY));
      return;
    }
    if (
      tapStart.current &&
      Math.hypot(
        e.clientX - tapStart.current.x,
        e.clientY - tapStart.current.y,
      ) > 8
    ) {
      tapStart.current = null; // a drag, not a tap
      setTip(null);
    }
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    const pts = [...pointers.current.values()];

    if (pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      setView((v) => {
        if (!gesture.current) gesture.current = { dist, view: v, mid };
        const g = gesture.current;
        const zoomed = zoomAt(
          g.view,
          g.view.scale * (dist / g.dist),
          g.mid.x,
          g.mid.y,
        );
        return clamp({
          ...zoomed,
          x: zoomed.x + mid.x - g.mid.x,
          y: zoomed.y + mid.y - g.mid.y,
        });
      });
    } else {
      setView((v) =>
        v.scale > 1
          ? clamp({ ...v, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y })
          : v,
      );
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const single = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    gesture.current = null;
    // A short tap on a touch screen names the country under the finger; tapping the sea hides it.
    const t = tapStart.current;
    tapStart.current = null;
    if (
      interactive &&
      e.pointerType !== "mouse" &&
      single &&
      t &&
      Date.now() - t.at < 500 &&
      lastTap.current !== 0
    ) {
      setTip(tipAt(e.clientX, e.clientY));
    }
  }

  const zoomed = view.scale > 1;
  const button =
    "grid size-9 place-items-center rounded-lg border border-line bg-card/95 text-lg font-semibold text-ink shadow-sm hover:bg-paper disabled:opacity-40 focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none";

  return (
    <div className="relative">
      <div
        ref={box}
        className={`relative overflow-hidden rounded-lg select-none ${zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
        // Once zoomed in, touch drags pan the map; otherwise vertical swipes still scroll the page.
        style={{
          aspectRatio: `${width} / ${height}`,
          touchAction: zoomed ? "none" : "pan-y",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setTip(null);
        }}
        onDoubleClick={(e) => {
          const p = local(e);
          setView((v) => zoomAt(v, v.scale * 2, p.x, p.y));
        }}
      >
        {inline && inline.src === shown ? (
          <div
            role="img"
            aria-label={alt}
            className="absolute top-0 left-0 max-w-none [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
            style={{
              width: `${view.scale * 100}%`,
              transform: `translate(${view.x}px, ${view.y}px)`,
            }}
            // Our own server-generated map (names are escaped there), from the same file as the image.
            dangerouslySetInnerHTML={{ __html: inline.svg }}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a server-generated SVG; nothing to optimise
          <img
            src={shown}
            width={width}
            height={height}
            alt={alt}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="absolute top-0 left-0 h-auto max-w-none"
            style={{
              width: `${view.scale * 100}%`,
              transform: `translate(${view.x}px, ${view.y}px)`,
            }}
          />
        )}
        {tip && (
          <div
            aria-hidden
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
            style={{
              left: Math.min(Math.max(tip.x, 70), tip.w - 70),
              top: Math.max(tip.y - 10, 44),
            }}
          >
            <span className="block text-[13px] font-semibold">{tip.name}</span>
            <span className="flex items-center gap-1.5 text-white/80">
              <span
                className={`size-2 rounded-full ${STATUS_DOT[tip.status] ?? "bg-line"}`}
              />
              {STATUS_LABEL[tip.status] ?? "Not covered"}
            </span>
          </div>
        )}
        <p
          aria-hidden
          className={`pointer-events-none absolute inset-0 grid place-items-center bg-ink/30 text-sm font-medium text-white transition-opacity ${
            hint ? "opacity-100" : "opacity-0"
          }`}
        >
          Use Ctrl + scroll (⌘ + scroll on Mac) to zoom
        </p>
      </div>
      <div className="absolute top-2 right-2 flex flex-col gap-1.5">
        <button
          type="button"
          className={button}
          aria-label="Zoom in"
          title="Zoom in"
          disabled={view.scale >= MAX_SCALE}
          onClick={() =>
            setView((v) => zoomAt(v, v.scale * STEP, centre().x, centre().y))
          }
        >
          +
        </button>
        <button
          type="button"
          className={button}
          aria-label="Zoom out"
          title="Zoom out"
          disabled={!zoomed}
          onClick={() =>
            setView((v) => zoomAt(v, v.scale / STEP, centre().x, centre().y))
          }
        >
          −
        </button>
        {zoomed && (
          <button
            type="button"
            className={`${button} text-xs`}
            aria-label="Reset zoom"
            title="Reset zoom"
            onClick={() => setView(START)}
          >
            ↺
          </button>
        )}
      </div>
    </div>
  );
}
