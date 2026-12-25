"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
  SlidersHorizontal,
  Layers,
  RotateCcw,
  Eraser,
  Loader2,
  X,
} from "lucide-react";
import UploadZone from "@/components/UploadZone";
import CropCanvas from "@/components/CropCanvas";
import ThumbnailStrip from "@/components/ThumbnailStrip";
import ControlPanel from "@/components/ControlPanel";
import ExportModal from "@/components/ExportModal";
import RevertModal from "@/components/RevertModal";
import ApplyModal from "@/components/ApplyModal";
import LanguageToggle from "@/components/LanguageToggle";
import { TRANSLATIONS } from "@/lib/i18n";
import {
  computeCenteredCrop,
  createDefaultEditState,
  fitCropToRatio,
  getStageDimensions,
  getTargetAspectRatio,
  loadImageElement,
} from "@/lib/imageUtils";

let idCounter = 1;

export default function ImageCropperApp() {
  const [lang, setLang] = useState("th");
  const [items, setItems] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [globalTemplate, setGlobalTemplate] = useState("{name}_cropped");
  const [exportFormat, setExportFormat] = useState("jpg");
  const [showGrid, setShowGrid] = useState(true);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isRevertOpen, setIsRevertOpen] = useState(false);
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [isMobilePanelOpen, setIsMobilePanelOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [bgModel, setBgModel] = useState("isnet_fp16");
  const [bgStatus, setBgStatus] = useState({
    active: false,
    percent: 0,
    label: "",
    error: "",
  });

  const t = TRANSLATIONS[lang] || TRANSLATIONS.th;

  // Load persisted language preference
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("crop_lang");
      if (saved === "en" || saved === "th") setLang(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleLangChange = useCallback((nextLang) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem("crop_lang", nextLang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, []);

  // Load selected image files (single, multiple, or folder)
  const handleFilesSelected = useCallback(
    async (fileList) => {
      const imageFiles = fileList
        .filter((f) => f.type && f.type.startsWith("image/"))
        .sort((a, b) =>
          (a.webkitRelativePath || a.name).localeCompare(
            b.webkitRelativePath || b.name,
            undefined,
            { numeric: true, sensitivity: "base" }
          )
        );

      if (imageFiles.length === 0) {
        showToast(t.toastNoImages);
        return;
      }

      const loadedItems = [];
      for (const file of imageFiles) {
        const url = URL.createObjectURL(file);
        try {
          const img = await loadImageElement(url);
          loadedItems.push({
            id: `img_${Date.now()}_${idCounter++}`,
            name: file.name,
            relativePath: file.webkitRelativePath || file.name,
            file,
            url,
            originalUrl: url,
            bgRemovedUrl: null,
            bgRemoved: false,
            width: img.naturalWidth,
            height: img.naturalHeight,
            edit: createDefaultEditState(img.naturalWidth, img.naturalHeight),
          });
        } catch {
          URL.revokeObjectURL(url);
        }
      }

      if (loadedItems.length > 0) {
        setItems((prev) => {
          const next = [...prev, ...loadedItems];
          if (prev.length === 0) setActiveIndex(0);
          return next;
        });
        showToast(t.toastAdded(loadedItems.length));
      }
    },
    [showToast, t]
  );

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      items.forEach((it) => {
        if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
        if (it.bgRemovedUrl) URL.revokeObjectURL(it.bgRemovedUrl);
      });
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts: Left/Right arrows to navigate between images
  useEffect(() => {
    if (items.length === 0 || isExportOpen) return;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "ArrowLeft") {
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setActiveIndex((i) => Math.min(items.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [items.length, isExportOpen]);

  const activeItem = items[activeIndex] || null;

  const updateCurrentEdit = useCallback(
    (patch) => {
      setItems((prev) =>
        prev.map((it, idx) =>
          idx === activeIndex ? { ...it, edit: { ...it.edit, ...patch } } : it
        )
      );
    },
    [activeIndex]
  );

  const handleCropChange = useCallback(
    (newCrop) => {
      updateCurrentEdit({ crop: newCrop });
    },
    [updateCurrentEdit]
  );

  const handleSelectAspectRatio = useCallback(
    (aspectId) => {
      if (!activeItem) return;
      const { w: stageW, h: stageH } = getStageDimensions(
        activeItem.width,
        activeItem.height,
        activeItem.edit.rotate90
      );
      const targetRatio = getTargetAspectRatio(aspectId, stageW, stageH);

      let nextCrop = activeItem.edit.crop;
      if (aspectId === "ORIGINAL") {
        nextCrop = computeCenteredCrop(stageW, stageH, stageW / stageH);
      } else if (aspectId === "FREEFORM") {
        nextCrop = { ...activeItem.edit.crop };
      } else if (targetRatio) {
        nextCrop = fitCropToRatio(
          activeItem.edit.crop,
          stageW,
          stageH,
          targetRatio
        );
      }

      updateCurrentEdit({ aspectRatio: aspectId, crop: nextCrop });
    },
    [activeItem, updateCurrentEdit]
  );

  const handleRotate90 = useCallback(
    (delta) => {
      if (!activeItem) return;
      const nextRot = ((activeItem.edit.rotate90 + delta) % 360 + 360) % 360;
      const { w: stageW, h: stageH } = getStageDimensions(
        activeItem.width,
        activeItem.height,
        nextRot
      );
      const targetRatio = getTargetAspectRatio(
        activeItem.edit.aspectRatio,
        stageW,
        stageH
      );
      const nextCrop = targetRatio
        ? computeCenteredCrop(stageW, stageH, targetRatio)
        : { x: 0, y: 0, w: 1, h: 1 };

      updateCurrentEdit({ rotate90: nextRot, crop: nextCrop });
    },
    [activeItem, updateCurrentEdit]
  );

  const handleResetCurrent = useCallback(() => {
    if (!activeItem) return;
    updateCurrentEdit(
      createDefaultEditState(activeItem.width, activeItem.height)
    );
    showToast(t.toastReset);
  }, [activeItem, updateCurrentEdit, showToast, t]);

  const handleRevertIndices = useCallback(
    (indices) => {
      if (!indices || indices.length === 0) return;
      const targetSet = new Set(indices);
      setItems((prev) =>
        prev.map((it, idx) => {
          if (!targetSet.has(idx)) return it;
          if (it.bgRemovedUrl) {
            URL.revokeObjectURL(it.bgRemovedUrl);
          }
          return {
            ...it,
            url: it.originalUrl || it.url,
            bgRemovedUrl: null,
            bgRemoved: false,
            edit: createDefaultEditState(it.width, it.height),
          };
        })
      );
      showToast(t.toastReverted(indices.length));
    },
    [showToast, t]
  );

  // Toggle between original and cached BG-removed version for active image
  const handleToggleBgRemoved = useCallback(() => {
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx !== activeIndex || !it.bgRemovedUrl) return it;
        const nextFlag = !it.bgRemoved;
        return {
          ...it,
          bgRemoved: nextFlag,
          url: nextFlag ? it.bgRemovedUrl : it.originalUrl || it.url,
        };
      })
    );
  }, [activeIndex]);

  // Run IMG.LY background removal on a single item index
  const runBgRemovalOnIndex = useCallback(
    async (idx, { batchLabel = "" } = {}) => {
      const target = items[idx];
      if (!target) return false;

      setBgStatus({
        active: true,
        percent: 5,
        label: batchLabel || t.bgDownloadingModel,
        error: "",
      });

      const imglyModule = await import("@imgly/background-removal");
      const removeBackground =
        imglyModule.removeBackground || imglyModule.default;

      if (typeof removeBackground !== "function") {
        throw new Error("removeBackground function not found in @imgly/background-removal");
      }

      // Pass the actual File/Blob when available (avoids blob: URI fetch issues)
      const imageInput = target.file || target.originalUrl || target.url;

      const config = {
        device: "cpu",
        model: bgModel,
        output: { format: "image/png", quality: 1 },
        progress: (key, current, total) => {
          const pct =
            total && total > 0
              ? Math.min(99, Math.max(5, Math.round((current / total) * 100)))
              : 50;
          const k = String(key || "").toLowerCase();
          const isModel =
            k.includes("fetch") ||
            k.includes("model") ||
            k.includes("wasm") ||
            k.includes("onnx");
          setBgStatus({
            active: true,
            percent: pct,
            label: batchLabel
              ? `${batchLabel} · ${isModel ? t.bgDownloadingModel : t.bgRemoving}`
              : isModel
                ? t.bgDownloadingModel
                : t.bgRemoving,
            error: "",
          });
        },
      };

      let blob;
      try {
        blob = await removeBackground(imageInput, config);
      } catch (primaryErr) {
        // Fallback: if using original File failed, retry with blob fetched from originalUrl
        console.warn("[IMG.LY] Primary attempt failed, retrying with data blob...", primaryErr);
        const res = await fetch(target.originalUrl || target.url);
        const fallbackBlob = await res.blob();
        blob = await removeBackground(fallbackBlob, config);
      }

      const newUrl = URL.createObjectURL(blob);
      setItems((prev) =>
        prev.map((it, i) => {
          if (i !== idx) return it;
          if (it.bgRemovedUrl) URL.revokeObjectURL(it.bgRemovedUrl);
          return {
            ...it,
            url: newUrl,
            bgRemovedUrl: newUrl,
            bgRemoved: true,
          };
        })
      );
      return true;
    },
    [items, bgModel, t]
  );

  const handleRemoveBgCurrent = useCallback(async () => {
    if (!activeItem || bgStatus.active) return;
    try {
      await runBgRemovalOnIndex(activeIndex);
      setExportFormat("png");
      setBgStatus({ active: false, percent: 0, label: "", error: "" });
      showToast(t.toastBgRemoved);
    } catch (err) {
      console.error("[IMG.LY Background Removal Error]", err);
      const detail = err?.message || String(err);
      setBgStatus({
        active: false,
        percent: 0,
        label: "",
        error: detail,
      });
      showToast(`${t.toastBgError} (${detail.slice(0, 60)})`);
    }
  }, [activeItem, activeIndex, bgStatus.active, runBgRemovalOnIndex, showToast, t]);

  const handleRemoveBgAll = useCallback(async () => {
    if (items.length === 0 || bgStatus.active) return;
    let successCount = 0;
    try {
      for (let i = 0; i < items.length; i++) {
        await runBgRemovalOnIndex(i, {
          batchLabel: `${i + 1}/${items.length}`,
        });
        successCount++;
      }
      setExportFormat("png");
      setBgStatus({ active: false, percent: 0, label: "", error: "" });
      showToast(t.toastBgRemovedAll(successCount));
    } catch (err) {
      console.error("[IMG.LY Batch Background Removal Error]", err);
      const detail = err?.message || String(err);
      setBgStatus({
        active: false,
        percent: 0,
        label: "",
        error: detail,
      });
      showToast(`${t.toastBgError} (${detail.slice(0, 60)})`);
    }
  }, [items.length, bgStatus.active, runBgRemovalOnIndex, showToast, t]);

  const handleApplyToIndices = useCallback(
    (
      indices,
      opts = { crop: true, rotate: true, depth: true, size: true, filename: true }
    ) => {
      if (!activeItem || !indices || indices.length === 0) return;
      const src = activeItem.edit;
      const targetSet = new Set(indices);
      setItems((prev) =>
        prev.map((it, idx) => {
          if (!targetSet.has(idx)) return it;
          const nextEdit = { ...it.edit };

          if (opts.rotate) {
            nextEdit.rotate90 = src.rotate90;
            nextEdit.fineAngle = src.fineAngle;
            nextEdit.flipH = src.flipH;
            nextEdit.flipV = src.flipV;
          }

          if (opts.depth) {
            nextEdit.perspectiveV = src.perspectiveV;
            nextEdit.perspectiveH = src.perspectiveH;
          }

          if (opts.crop) {
            const { w: stageW, h: stageH } = getStageDimensions(
              it.width,
              it.height,
              nextEdit.rotate90
            );
            const targetRatio = getTargetAspectRatio(
              src.aspectRatio,
              stageW,
              stageH
            );
            nextEdit.aspectRatio = src.aspectRatio;
            nextEdit.crop =
              src.aspectRatio === "FREEFORM" || src.aspectRatio === "ORIGINAL"
                ? { ...src.crop }
                : computeCenteredCrop(stageW, stageH, targetRatio);
          }

          if (opts.size) {
            nextEdit.outputWidth = src.outputWidth;
            nextEdit.outputHeight = src.outputHeight;
            nextEdit.lockOutputRatio = src.lockOutputRatio;
          }

          if (opts.filename) {
            nextEdit.filenameTemplate =
              src.filenameTemplate !== null
                ? src.filenameTemplate
                : globalTemplate;
          }

          return { ...it, edit: nextEdit };
        })
      );

      if (indices.length === items.length) {
        showToast(t.toastAppliedAll(items.length));
      } else {
        showToast(t.toastAppliedSelected(indices.length));
      }
    },
    [activeItem, items.length, globalTemplate, showToast, t]
  );

  const handleApplyToAll = useCallback(() => {
    setIsApplyOpen(true);
  }, []);

  const handleApplyFilenameToIndices = useCallback(
    (indices, template) => {
      if (!indices || indices.length === 0) return;
      const targetSet = new Set(indices);
      setItems((prev) =>
        prev.map((it, idx) =>
          targetSet.has(idx)
            ? { ...it, edit: { ...it.edit, filenameTemplate: template } }
            : it
        )
      );
      showToast(t.toastFilenameApplied(indices.length));
    },
    [showToast, t]
  );

  const handleApplyToSelected = useCallback(() => {
    if (!activeItem || selectedIndices.length === 0) return;
    const src = activeItem.edit;
    const targetSet = new Set(selectedIndices);
    setItems((prev) =>
      prev.map((it, idx) => {
        if (!targetSet.has(idx)) return it;
        const { w: stageW, h: stageH } = getStageDimensions(
          it.width,
          it.height,
          src.rotate90
        );
        const targetRatio = getTargetAspectRatio(
          src.aspectRatio,
          stageW,
          stageH
        );
        const crop =
          src.aspectRatio === "FREEFORM" || src.aspectRatio === "ORIGINAL"
            ? { ...src.crop }
            : computeCenteredCrop(stageW, stageH, targetRatio);
        return {
          ...it,
          edit: {
            ...it.edit,
            aspectRatio: src.aspectRatio,
            crop,
            rotate90: src.rotate90,
            fineAngle: src.fineAngle,
            perspectiveV: src.perspectiveV,
            perspectiveH: src.perspectiveH,
            flipH: src.flipH,
            flipV: src.flipV,
            outputWidth: src.outputWidth,
            outputHeight: src.outputHeight,
            lockOutputRatio: src.lockOutputRatio,
          },
        };
      })
    );
    showToast(t.toastAppliedSelected(selectedIndices.length));
  }, [activeItem, selectedIndices, showToast, t]);

  const handleRevertSelected = useCallback(() => {
    if (selectedIndices.length === 0) return;
    handleRevertIndices(selectedIndices);
  }, [selectedIndices, handleRevertIndices]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIndices.length === 0) return;
    const targetSet = new Set(selectedIndices);
    const count = selectedIndices.length;
    setItems((prev) => {
      prev.forEach((it, idx) => {
        if (targetSet.has(idx)) {
          if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
          if (it.bgRemovedUrl) URL.revokeObjectURL(it.bgRemovedUrl);
        }
      });
      const next = prev.filter((_, idx) => !targetSet.has(idx));
      if (next.length === 0) {
        setActiveIndex(0);
      } else {
        setActiveIndex((cur) => Math.min(cur, next.length - 1));
      }
      return next;
    });
    setSelectedIndices([]);
    showToast(t.toastDeletedSelected(count));
  }, [selectedIndices, showToast, t]);

  const handleDuplicateSelected = useCallback(async () => {
    if (selectedIndices.length === 0) return;
    const sorted = [...selectedIndices].sort((a, b) => a - b);
    const duplicates = [];

    for (const idx of sorted) {
      const source = items[idx];
      if (!source) continue;
      const newOriginalUrl = source.file
        ? URL.createObjectURL(source.file)
        : source.originalUrl;

      let newBgRemovedUrl = null;
      if (source.bgRemovedUrl) {
        try {
          const res = await fetch(source.bgRemovedUrl);
          const bgBlob = await res.blob();
          newBgRemovedUrl = URL.createObjectURL(bgBlob);
        } catch {
          newBgRemovedUrl = null;
        }
      }

      duplicates.push({
        ...source,
        id: `img_${Date.now()}_${idCounter++}`,
        originalUrl: newOriginalUrl,
        bgRemovedUrl: newBgRemovedUrl,
        bgRemoved: Boolean(source.bgRemoved && newBgRemovedUrl),
        url:
          source.bgRemoved && newBgRemovedUrl
            ? newBgRemovedUrl
            : newOriginalUrl,
        edit: {
          ...source.edit,
          crop: { ...source.edit.crop },
        },
      });
    }

    if (duplicates.length > 0) {
      setItems((prev) => [...prev, ...duplicates]);
      setSelectedIndices([]);
      showToast(t.toastDuplicatedSelected(duplicates.length));
    }
  }, [items, selectedIndices, showToast, t]);

  const handleRemoveBgSelected = useCallback(async () => {
    if (selectedIndices.length === 0 || bgStatus.active) return;
    const sorted = [...selectedIndices].sort((a, b) => a - b);
    let successCount = 0;
    try {
      for (let i = 0; i < sorted.length; i++) {
        await runBgRemovalOnIndex(sorted[i], {
          batchLabel: `${i + 1}/${sorted.length}`,
        });
        successCount++;
      }
      setExportFormat("png");
      setBgStatus({ active: false, percent: 0, label: "", error: "" });
      showToast(t.toastBgRemovedAll(successCount));
    } catch (err) {
      console.error("[IMG.LY Selected BG Removal Error]", err);
      const detail = err?.message || String(err);
      setBgStatus({ active: false, percent: 0, label: "", error: detail });
      showToast(`${t.toastBgError} (${detail.slice(0, 60)})`);
    }
  }, [selectedIndices, bgStatus.active, runBgRemovalOnIndex, showToast, t]);

  const handleRemoveItem = useCallback(
    (idx) => {
      setItems((prev) => {
        const target = prev[idx];
        if (target) {
          if (target.originalUrl) URL.revokeObjectURL(target.originalUrl);
          if (target.bgRemovedUrl) URL.revokeObjectURL(target.bgRemovedUrl);
        }
        const next = prev.filter((_, i) => i !== idx);
        if (next.length === 0) {
          setActiveIndex(0);
        } else if (activeIndex >= next.length) {
          setActiveIndex(next.length - 1);
        } else if (idx < activeIndex) {
          setActiveIndex(activeIndex - 1);
        }
        return next;
      });
      setSelectedIndices((prev) =>
        prev
          .filter((i) => i !== idx)
          .map((i) => (i > idx ? i - 1 : i))
      );
      showToast(t.toastDeleted);
    },
    [activeIndex, showToast, t]
  );

  const handleDuplicateItem = useCallback(
    async (idx) => {
      const source = items[idx];
      if (!source) return;

      const newOriginalUrl = source.file
        ? URL.createObjectURL(source.file)
        : source.originalUrl;

      let newBgRemovedUrl = null;
      if (source.bgRemovedUrl) {
        try {
          const res = await fetch(source.bgRemovedUrl);
          const bgBlob = await res.blob();
          newBgRemovedUrl = URL.createObjectURL(bgBlob);
        } catch {
          newBgRemovedUrl = null;
        }
      }

      const duplicate = {
        ...source,
        id: `img_${Date.now()}_${idCounter++}`,
        originalUrl: newOriginalUrl,
        bgRemovedUrl: newBgRemovedUrl,
        bgRemoved: Boolean(source.bgRemoved && newBgRemovedUrl),
        url:
          source.bgRemoved && newBgRemovedUrl
            ? newBgRemovedUrl
            : newOriginalUrl,
        edit: {
          ...source.edit,
          crop: { ...source.edit.crop },
        },
      };

      setItems((prev) => {
        const next = [...prev];
        next.splice(idx + 1, 0, duplicate);
        return next;
      });
      setActiveIndex(idx + 1);
      showToast(t.toastDuplicated);
    },
    [items, showToast, t]
  );

  const handleReorderItems = useCallback(
    (fromIdx, toIdx) => {
      if (fromIdx === toIdx) return;
      setItems((prev) => {
        if (
          fromIdx < 0 ||
          toIdx < 0 ||
          fromIdx >= prev.length ||
          toIdx >= prev.length
        ) {
          return prev;
        }
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return next;
      });

      setActiveIndex((cur) => {
        if (cur === fromIdx) return toIdx;
        if (fromIdx < cur && toIdx >= cur) return cur - 1;
        if (fromIdx > cur && toIdx <= cur) return cur + 1;
        return cur;
      });
      setSelectedIndices([]);
    },
    []
  );

  const handleClearAll = useCallback(() => {
    items.forEach((it) => {
      if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
      if (it.bgRemovedUrl) URL.revokeObjectURL(it.bgRemovedUrl);
    });
    setItems([]);
    setSelectedIndices([]);
    setActiveIndex(0);
  }, [items]);

  // Empty state landing screen
  if (items.length === 0) {
    return (
      <UploadZone
        onFilesSelected={handleFilesSelected}
        lang={lang}
        onLangChange={handleLangChange}
      />
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-zinc-50 overflow-hidden">
      {/* Top Minimal Header Bar */}
      <header className="h-14 shrink-0 bg-white border-b border-zinc-200 px-3 sm:px-5 flex items-center justify-between gap-3 z-20">
        {/* Left: Brand & File Name */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-zinc-950 text-white flex items-center justify-center text-xs font-bold tracking-tighter">
              C.
            </div>
            <span className="hidden sm:inline text-sm font-semibold tracking-tight text-zinc-950">
              CROP<span className="text-zinc-400">.</span>
            </span>
          </div>
          <div className="h-4 w-px bg-zinc-200 hidden sm:block" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-zinc-900 truncate max-w-[140px] sm:max-w-xs">
              {activeItem?.name}
            </p>
            <p className="text-[10px] text-zinc-400 tabular-nums hidden sm:block">
              {t.original} {activeItem?.width} × {activeItem?.height} px
            </p>
          </div>
        </div>

        {/* Center: Prev / Next Navigation */}
        {items.length > 1 && (
          <div className="hidden md:flex items-center gap-1.5 bg-zinc-100 rounded-xl p-1">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-700 hover:bg-white disabled:opacity-30 transition-all cursor-pointer disabled:cursor-not-allowed"
              title={t.prevImage}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-semibold text-zinc-900 tabular-nums min-w-[52px] text-center">
              {activeIndex + 1} / {items.length}
            </span>
            <button
              type="button"
              disabled={activeIndex === items.length - 1}
              onClick={() =>
                setActiveIndex((i) => Math.min(items.length - 1, i + 1))
              }
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-700 hover:bg-white disabled:opacity-30 transition-all cursor-pointer disabled:cursor-not-allowed"
              title={t.nextImage}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageToggle
            lang={lang}
            onChange={handleLangChange}
            className="hidden sm:inline-flex"
          />

          {items.length > 1 && (
            <button
              type="button"
              onClick={handleApplyToAll}
              title={t.applyToAllTitle}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-300 bg-white text-xs font-medium text-zinc-800 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-all duration-200 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t.applyToAllShort}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsRevertOpen(true)}
            title={t.revertTitle}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 hover:border-zinc-400 transition-all duration-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{t.revertShort}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsMobilePanelOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.tools}</span>
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            title={t.clearAll}
            className="w-8 h-8 rounded-xl border border-zinc-200 text-zinc-500 hover:text-zinc-950 hover:border-zinc-400 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800 transition-all duration-200 active:scale-[0.98] shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.saveZip}</span>
          </button>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Sidebar / Bottom Filmstrip */}
        <div className="order-2 lg:order-1 flex lg:h-full">
          <ThumbnailStrip
            items={items}
            activeIndex={activeIndex}
            selectedIndices={selectedIndices}
            onSelectionChange={setSelectedIndices}
            onSelect={setActiveIndex}
            onRemove={handleRemoveItem}
            onDuplicate={handleDuplicateItem}
            onReorder={handleReorderItems}
            onAddFiles={handleFilesSelected}
            onApplyToSelected={handleApplyToSelected}
            onDuplicateSelected={handleDuplicateSelected}
            onRevertSelected={handleRevertSelected}
            onDeleteSelected={handleDeleteSelected}
            onRemoveBgSelected={handleRemoveBgSelected}
            isBgBusy={bgStatus.active}
            globalTemplate={globalTemplate}
            exportFormat={exportFormat}
            lang={lang}
          />
        </div>

        {/* Center Interactive Crop Canvas */}
        <main className="order-1 lg:order-2 flex-1 min-h-0 relative">
          <CropCanvas
            item={activeItem}
            onCropChange={handleCropChange}
            onDuplicate={() => handleDuplicateItem(activeIndex)}
            onDelete={() => handleRemoveItem(activeIndex)}
            showGrid={showGrid}
            lang={lang}
          />

          {/* Floating action pills right on the crop stage */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              disabled={bgStatus.active}
              onClick={handleRemoveBgCurrent}
              title={t.bgRemovalTitle}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/95 text-zinc-900 border border-zinc-200 text-[11px] font-medium backdrop-blur-sm shadow-sm hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-all duration-200 cursor-pointer disabled:opacity-60"
            >
              {bgStatus.active ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="tabular-nums">{bgStatus.percent}%</span>
                </>
              ) : (
                <>
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{t.removeBgShort}</span>
                </>
              )}
            </button>

            {items.length > 1 && (
              <button
                type="button"
                onClick={handleApplyToAll}
                title={t.applyToAllTitle}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-zinc-950/90 text-white text-[11px] font-medium backdrop-blur-sm shadow-md border border-white/10 hover:bg-zinc-800 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t.applyToAllShort}</span>
              </button>
            )}
          </div>

          {/* Mobile floating prev/next pills */}
          {items.length > 1 && (
            <div className="md:hidden absolute bottom-3 left-3 flex items-center gap-1 bg-white/90 backdrop-blur-sm border border-zinc-200 rounded-full p-1 shadow-sm">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-800 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-semibold tabular-nums px-1 text-zinc-900">
                {activeIndex + 1}/{items.length}
              </span>
              <button
                type="button"
                disabled={activeIndex === items.length - 1}
                onClick={() =>
                  setActiveIndex((i) => Math.min(items.length - 1, i + 1))
                }
                className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-800 disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </main>

        {/* Right Desktop Control Panel */}
        <div className="hidden lg:flex lg:order-3 lg:h-full">
          <ControlPanel
            item={activeItem}
            itemIndex={activeIndex}
            globalTemplate={globalTemplate}
            onGlobalTemplateChange={setGlobalTemplate}
            exportFormat={exportFormat}
            onExportFormatChange={setExportFormat}
            showGrid={showGrid}
            onToggleGrid={() => setShowGrid((g) => !g)}
            onUpdateEdit={updateCurrentEdit}
            onSelectAspectRatio={handleSelectAspectRatio}
            onRotate90={handleRotate90}
            onResetCurrent={handleResetCurrent}
            onApplyToAll={handleApplyToAll}
            totalItems={items.length}
            selectedIndices={selectedIndices}
            onApplyFilenameToIndices={handleApplyFilenameToIndices}
            lang={lang}
            bgModel={bgModel}
            onBgModelChange={setBgModel}
            bgStatus={bgStatus}
            onRemoveBgCurrent={handleRemoveBgCurrent}
            onRemoveBgAll={handleRemoveBgAll}
            onToggleBgRemoved={handleToggleBgRemoved}
          />
        </div>
      </div>

      {/* Mobile Slide-Over Control Drawer */}
      {isMobilePanelOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-xs flex justify-end"
          onClick={() => setIsMobilePanelOpen(false)}
        >
          <div
            className="w-[88vw] max-w-sm h-full bg-white shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
                  {t.editToolsTitle}
                </span>
                <LanguageToggle lang={lang} onChange={handleLangChange} />
              </div>
              <button
                type="button"
                onClick={() => setIsMobilePanelOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <ControlPanel
                item={activeItem}
                itemIndex={activeIndex}
                globalTemplate={globalTemplate}
                onGlobalTemplateChange={setGlobalTemplate}
                exportFormat={exportFormat}
                onExportFormatChange={setExportFormat}
                showGrid={showGrid}
                onToggleGrid={() => setShowGrid((g) => !g)}
                onUpdateEdit={updateCurrentEdit}
                onSelectAspectRatio={handleSelectAspectRatio}
                onRotate90={handleRotate90}
                onResetCurrent={handleResetCurrent}
                onApplyToAll={handleApplyToAll}
                totalItems={items.length}
                selectedIndices={selectedIndices}
                onApplyFilenameToIndices={handleApplyFilenameToIndices}
                lang={lang}
                bgModel={bgModel}
                onBgModelChange={setBgModel}
                bgStatus={bgStatus}
                onRemoveBgCurrent={handleRemoveBgCurrent}
                onRemoveBgAll={handleRemoveBgAll}
                onToggleBgRemoved={handleToggleBgRemoved}
              />
            </div>
          </div>
        </div>
      )}

      {/* Export ZIP Modal */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        items={items}
        activeIndex={activeIndex}
        preselectedIndices={selectedIndices}
        globalTemplate={globalTemplate}
        exportFormat={exportFormat}
        onExportFormatChange={setExportFormat}
        lang={lang}
      />

      {/* Revert to Original Modal */}
      <RevertModal
        isOpen={isRevertOpen}
        onClose={() => setIsRevertOpen(false)}
        items={items}
        activeIndex={activeIndex}
        onConfirmRevert={handleRevertIndices}
        lang={lang}
      />

      {/* Apply to All / Selected Modal */}
      <ApplyModal
        isOpen={isApplyOpen}
        onClose={() => setIsApplyOpen(false)}
        items={items}
        activeIndex={activeIndex}
        preselectedIndices={selectedIndices}
        onConfirmApply={handleApplyToIndices}
        lang={lang}
      />

      {/* Subtle Monochrome Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-950 text-white text-xs font-medium shadow-lg pointer-events-none transition-all duration-200">
          {toast}
        </div>
      )}
    </div>
  );
}
