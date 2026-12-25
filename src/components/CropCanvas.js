"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Minus, Plus, Maximize2, Copy, Trash2 } from "lucide-react";
import {
  getTargetAspectRatio,
  loadImageElement,
  renderTransformedStage,
} from "@/lib/imageUtils";
import { TRANSLATIONS } from "@/lib/i18n";

const MIN_CROP_SIZE = 0.04; // 4% minimum normalized dimension
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;

export default function CropCanvas({
  item,
  onCropChange,
  onDuplicate,
  onDelete,
  showGrid = true,
  lang = "th",
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.th;
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const dragRef = useRef(null);
  const pinchRef = useRef(null);

  const [displaySize, setDisplaySize] = useState({ w: 0, h: 0 });
  const [stageDims, setStageDims] = useState({ w: 1, h: 1 });
  const [isLoaded, setIsLoaded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [contextMenu, setContextMenu] = useState(null);

  const edit = item?.edit;

  const clampZoom = useCallback((z) => {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
  }, []);

  // Close right-click context menu on outside click / escape
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [contextMenu]);

  // Ctrl + '+' / '-' / '0' keyboard zoom shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key;
      if (key === "+" || key === "=") {
        e.preventDefault();
        setZoom((z) => clampZoom(z + 0.15));
      } else if (key === "-" || key === "_") {
        e.preventDefault();
        setZoom((z) => clampZoom(z - 0.15));
      } else if (key === "0") {
        e.preventDefault();
        setZoom(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clampZoom]);

  // Ctrl + Mouse Wheel & Trackpad 2-finger pinch zoom (wheel event with ctrlKey)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        // Smooth exponential zoom for both mouse wheel and trackpad pinch
        const factor = Math.exp(-e.deltaY * 0.004);
        setZoom((z) => clampZoom(z * factor));
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchRef.current = {
          startDist: Math.hypot(dx, dy),
          startZoom: zoom,
        };
      }
    };

    const onTouchMove = (e) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (pinchRef.current.startDist > 0) {
          const scale = dist / pinchRef.current.startDist;
          setZoom(clampZoom(pinchRef.current.startZoom * scale));
        }
      }
    };

    const onTouchEnd = () => {
      pinchRef.current = null;
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd);
    return () => {
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
    };
  }, [clampZoom, zoom]);

  // Load image element whenever active item URL changes
  useEffect(() => {
    let cancelled = false;
    setIsLoaded(false);
    if (!item?.url) return;

    loadImageElement(item.url)
      .then((img) => {
        if (cancelled) return;
        imgRef.current = img;
        setIsLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setIsLoaded(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item?.url]);

  // Compute fitted display dimensions inside the container
  const updateDisplaySize = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !canvas.width || !canvas.height) return;

    const pad = 32;
    const availW = Math.max(120, container.clientWidth - pad);
    const availH = Math.max(120, container.clientHeight - pad);
    const ratio = canvas.width / canvas.height;

    let w = availW;
    let h = w / ratio;
    if (h > availH) {
      h = availH;
      w = h * ratio;
    }

    setDisplaySize({ w: Math.round(w), h: Math.round(h) });
  }, []);

  // Re-render transformed stage canvas when image or transforms change
  useEffect(() => {
    if (!isLoaded || !imgRef.current || !canvasRef.current || !edit) return;

    const rafId = requestAnimationFrame(() => {
      if (!canvasRef.current || !imgRef.current) return;
      const dims = renderTransformedStage(
        imgRef.current,
        canvasRef.current,
        edit,
        {
          maxDim: 1100,
          backgroundColor: null,
          highQuality: false,
        }
      );
      setStageDims({ w: dims.baseStageW, h: dims.baseStageH });
      updateDisplaySize();
    });

    return () => cancelAnimationFrame(rafId);
  }, [
    isLoaded,
    edit?.rotate90,
    edit?.fineAngle,
    edit?.perspectiveV,
    edit?.perspectiveH,
    edit?.flipH,
    edit?.flipV,
    item?.id,
    updateDisplaySize,
  ]);

  // Observe container resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => updateDisplaySize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [updateDisplaySize]);

  // Pointer drag handling for move & 8-handle resize
  const handlePointerDown = (e, mode) => {
    if (!edit || !displaySize.w || !displaySize.h) return;
    e.preventDefault();
    e.stopPropagation();

    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...edit.crop },
      boxW: displaySize.w * zoom,
      boxH: displaySize.h * zoom,
      targetRatio: getTargetAspectRatio(
        edit.aspectRatio,
        stageDims.w,
        stageDims.h
      ),
    };

    const handlePointerMove = (moveEvent) => {
      const d = dragRef.current;
      if (!d) return;

      const dx = (moveEvent.clientX - d.startX) / d.boxW;
      const dy = (moveEvent.clientY - d.startY) / d.boxH;
      const sc = d.startCrop;
      let { x, y, w, h } = sc;

      if (d.mode === "move") {
        x = Math.max(0, Math.min(1 - w, sc.x + dx));
        y = Math.max(0, Math.min(1 - h, sc.y + dy));
        onCropChange({ x, y, w, h });
        return;
      }

      const ratio = d.targetRatio; // px width / px height, or null for freeform
      const stageRatio = d.boxW / d.boxH;

      // Resize edges
      let left = sc.x;
      let top = sc.y;
      let right = sc.x + sc.w;
      let bottom = sc.y + sc.h;

      if (d.mode.includes("w")) left = Math.max(0, Math.min(right - MIN_CROP_SIZE, sc.x + dx));
      if (d.mode.includes("e")) right = Math.min(1, Math.max(left + MIN_CROP_SIZE, sc.x + sc.w + dx));
      if (d.mode.includes("n")) top = Math.max(0, Math.min(bottom - MIN_CROP_SIZE, sc.y + dy));
      if (d.mode.includes("s")) bottom = Math.min(1, Math.max(top + MIN_CROP_SIZE, sc.y + sc.h + dy));

      if (ratio) {
        // Lock aspect ratio in pixel coordinates (normW * stageRatio / normH = ratio)
        const normRatio = ratio / stageRatio; // w / h in normalized coords
        const isCorner = d.mode.length === 2;
        const isHoriz = d.mode === "e" || d.mode === "w";
        const isVert = d.mode === "n" || d.mode === "s";

        if (isCorner || isHoriz) {
          let newW = right - left;
          let newH = newW / normRatio;

          const anchorTop = d.mode.includes("s") || isHoriz;
          const anchorLeft = d.mode.includes("e");

          if (isHoriz) {
            const centerY = (sc.y + sc.h / 2);
            top = centerY - newH / 2;
            bottom = centerY + newH / 2;
            if (top < 0 || bottom > 1) {
              const maxH = Math.min(centerY, 1 - centerY) * 2;
              newH = Math.max(MIN_CROP_SIZE, maxH);
              newW = newH * normRatio;
              top = centerY - newH / 2;
              bottom = centerY + newH / 2;
              if (d.mode === "e") right = left + newW;
              else left = right - newW;
            }
          } else {
            if (anchorTop) {
              bottom = top + newH;
              if (bottom > 1) {
                bottom = 1;
                newH = bottom - top;
                newW = newH * normRatio;
                if (anchorLeft) right = left + newW;
                else left = right - newW;
              }
            } else {
              top = bottom - newH;
              if (top < 0) {
                top = 0;
                newH = bottom - top;
                newW = newH * normRatio;
                if (anchorLeft) right = left + newW;
                else left = right - newW;
              }
            }
          }
        } else if (isVert) {
          let newH = bottom - top;
          let newW = newH * normRatio;
          const centerX = sc.x + sc.w / 2;
          left = centerX - newW / 2;
          right = centerX + newW / 2;
          if (left < 0 || right > 1) {
            const maxW = Math.min(centerX, 1 - centerX) * 2;
            newW = Math.max(MIN_CROP_SIZE, maxW);
            newH = newW / normRatio;
            left = centerX - newW / 2;
            right = centerX + newW / 2;
            if (d.mode === "s") bottom = top + newH;
            else top = bottom - newH;
          }
        }
      }

      x = Math.max(0, left);
      y = Math.max(0, top);
      w = Math.max(MIN_CROP_SIZE, Math.min(1 - x, right - left));
      h = Math.max(MIN_CROP_SIZE, Math.min(1 - y, bottom - top));

      onCropChange({ x, y, w, h });
    };

    const handlePointerUp = () => {
      dragRef.current = null;
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };

  const crop = edit?.crop || { x: 0, y: 0, w: 1, h: 1 };
  const cropPxW = Math.round(crop.w * stageDims.w);
  const cropPxH = Math.round(crop.h * stageDims.h);

  const hasTransparency =
    Boolean(item?.bgRemoved) ||
    Math.abs(edit?.perspectiveV || 0) > 0.05 ||
    Math.abs(edit?.perspectiveH || 0) > 0.05 ||
    Math.abs(edit?.fineAngle || 0) > 0.05;

  const zoomedW = displaySize.w ? Math.round(displaySize.w * zoom) : 0;
  const zoomedH = displaySize.h ? Math.round(displaySize.h * zoom) : 0;

  const handleCanvasContextMenu = (e) => {
    if (!onDuplicate && !onDelete) return;
    e.preventDefault();
    e.stopPropagation();
    const menuW = 168;
    const menuH = 92;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 8);
    setContextMenu({ x, y });
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex canvas-backdrop select-none overflow-auto thin-scroll"
    >
      {/* Centering wrapper that allows scrolling when zoomed past viewport */}
      <div className="min-w-full min-h-full flex items-center justify-center p-4">
        {/* Fitted Canvas Wrapper */}
        <div
          onContextMenu={handleCanvasContextMenu}
          className={`relative shrink-0 transition-opacity duration-300 ${
            isLoaded ? "opacity-100" : "opacity-0"
          }`}
          style={{
            width: zoomedW || "auto",
            height: zoomedH || "auto",
          }}
        >
          {/* Main Transformed Image Canvas */}
          <canvas
            ref={canvasRef}
            className={`w-full h-full block rounded-sm shadow-sm ${
              hasTransparency ? "transparency-grid" : "bg-white"
            }`}
            style={{
              width: zoomedW || "auto",
              height: zoomedH || "auto",
            }}
          />

        {/* Interactive Crop Overlay */}
        {isLoaded && displaySize.w > 0 && (
          <div className="absolute inset-0">
            {/* Darkened outer mask using 4 crisp strips */}
            <div
              className="absolute bg-black/50 transition-colors duration-200 pointer-events-none"
              style={{ top: 0, left: 0, right: 0, height: `${crop.y * 100}%` }}
            />
            <div
              className="absolute bg-black/50 transition-colors duration-200 pointer-events-none"
              style={{
                bottom: 0,
                left: 0,
                right: 0,
                height: `${Math.max(0, (1 - crop.y - crop.h) * 100)}%`,
              }}
            />
            <div
              className="absolute bg-black/50 transition-colors duration-200 pointer-events-none"
              style={{
                top: `${crop.y * 100}%`,
                height: `${crop.h * 100}%`,
                left: 0,
                width: `${crop.x * 100}%`,
              }}
            />
            <div
              className="absolute bg-black/50 transition-colors duration-200 pointer-events-none"
              style={{
                top: `${crop.y * 100}%`,
                height: `${crop.h * 100}%`,
                right: 0,
                width: `${Math.max(0, (1 - crop.x - crop.w) * 100)}%`,
              }}
            />

            {/* Active Crop Box */}
            <div
              onPointerDown={(e) => handlePointerDown(e, "move")}
              className="absolute border border-white/95 shadow-[0_0_0_1px_rgba(0,0,0,0.5)] cursor-move touch-none"
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
            >
              {/* Rule of Thirds Grid */}
              {showGrid && (
                <div className="absolute inset-0 pointer-events-none opacity-65">
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-white/60 shadow-[0_1px_0_rgba(0,0,0,0.18)]" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-white/60 shadow-[0_1px_0_rgba(0,0,0,0.18)]" />
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/60 shadow-[1px_0_0_rgba(0,0,0,0.18)]" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/60 shadow-[1px_0_0_rgba(0,0,0,0.18)]" />
                </div>
              )}

              {/* Dimension badge */}
              <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-zinc-950/85 text-white text-[10px] font-medium tabular-nums whitespace-nowrap pointer-events-none backdrop-blur-sm">
                {cropPxW} × {cropPxH} px
              </div>

              {/* Corner L-handles */}
              <div
                onPointerDown={(e) => handlePointerDown(e, "nw")}
                className="absolute -top-1.5 -left-1.5 w-5 h-5 cursor-nwse-resize touch-none group"
              >
                <span className="absolute top-1 left-1 w-3.5 h-[3px] bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
                <span className="absolute top-1 left-1 w-[3px] h-3.5 bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
              </div>
              <div
                onPointerDown={(e) => handlePointerDown(e, "ne")}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 cursor-nesw-resize touch-none group"
              >
                <span className="absolute top-1 right-1 w-3.5 h-[3px] bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
                <span className="absolute top-1 right-1 w-[3px] h-3.5 bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
              </div>
              <div
                onPointerDown={(e) => handlePointerDown(e, "sw")}
                className="absolute -bottom-1.5 -left-1.5 w-5 h-5 cursor-nesw-resize touch-none group"
              >
                <span className="absolute bottom-1 left-1 w-3.5 h-[3px] bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
                <span className="absolute bottom-1 left-1 w-[3px] h-3.5 bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
              </div>
              <div
                onPointerDown={(e) => handlePointerDown(e, "se")}
                className="absolute -bottom-1.5 -right-1.5 w-5 h-5 cursor-nwse-resize touch-none group"
              >
                <span className="absolute bottom-1 right-1 w-3.5 h-[3px] bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
                <span className="absolute bottom-1 right-1 w-[3px] h-3.5 bg-white rounded-full shadow-sm transition-transform group-hover:scale-110" />
              </div>

              {/* Edge Handles */}
              <div
                onPointerDown={(e) => handlePointerDown(e, "n")}
                className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-8 h-3 cursor-ns-resize touch-none flex items-center justify-center"
              >
                <span className="w-6 h-[3px] bg-white rounded-full shadow-sm" />
              </div>
              <div
                onPointerDown={(e) => handlePointerDown(e, "s")}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-3 cursor-ns-resize touch-none flex items-center justify-center"
              >
                <span className="w-6 h-[3px] bg-white rounded-full shadow-sm" />
              </div>
              <div
                onPointerDown={(e) => handlePointerDown(e, "w")}
                className="absolute top-1/2 -left-1.5 -translate-y-1/2 h-8 w-3 cursor-ew-resize touch-none flex items-center justify-center"
              >
                <span className="h-6 w-[3px] bg-white rounded-full shadow-sm" />
              </div>
              <div
                onPointerDown={(e) => handlePointerDown(e, "e")}
                className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-8 w-3 cursor-ew-resize touch-none flex items-center justify-center"
              >
                <span className="h-6 w-[3px] bg-white rounded-full shadow-sm" />
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Loading Indicator */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-6 h-6 border-2 border-zinc-300 border-t-zinc-950 rounded-full animate-spin" />
        </div>
      )}

      {/* Subtle Floating Zoom Control Pill */}
      {isLoaded && (
        <div className="fixed lg:absolute bottom-3 left-1/2 -translate-x-1/2 z-20 hidden sm:inline-flex items-center gap-1 rounded-full bg-white/95 border border-zinc-200 px-2 py-1 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            title={t.zoomOut}
            onClick={() => setZoom((z) => clampZoom(z - 0.15))}
            className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={t.zoomReset}
            onClick={() => setZoom(1)}
            className="px-2 text-[11px] font-semibold text-zinc-900 tabular-nums hover:underline cursor-pointer min-w-[46px] text-center"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            title={t.zoomIn}
            onClick={() => setZoom((z) => clampZoom(z + 0.15))}
            className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              title={t.zoomReset}
              onClick={() => setZoom(1)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer ml-0.5"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Right-click Context Menu on Canvas */}
      {contextMenu && (
        <div
          className="fixed z-50 w-40 rounded-xl border border-zinc-200 bg-white shadow-xl py-1.5"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {onDuplicate && (
            <button
              type="button"
              onClick={() => {
                onDuplicate();
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-zinc-600" />
              <span>{t.duplicateImage}</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete();
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-950 hover:text-white transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.deleteImage}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
