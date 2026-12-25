"use client";

import { useRef, useState, useEffect } from "react";
import {
  Plus,
  FolderPlus,
  X,
  Check,
  Copy,
  Trash2,
  RotateCcw,
  Layers,
  Eraser,
  CheckSquare,
  Square,
} from "lucide-react";
import { isStateModified, formatOutputFilename } from "@/lib/imageUtils";
import { TRANSLATIONS } from "@/lib/i18n";

export default function ThumbnailStrip({
  items,
  activeIndex,
  selectedIndices = [],
  onSelectionChange,
  onSelect,
  onRemove,
  onDuplicate,
  onReorder,
  onAddFiles,
  onApplyToSelected,
  onDuplicateSelected,
  onRevertSelected,
  onDeleteSelected,
  onRemoveBgSelected,
  isBgBusy = false,
  globalTemplate = "{name}_cropped",
  exportFormat = "jpg",
  lang,
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.th;
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const lastClickedRef = useRef(activeIndex);

  // Drag-and-drop reorder state
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  // Right-click context menu state
  const [contextMenu, setContextMenu] = useState(null); // { x, y, index }

  const selectedSet = new Set(selectedIndices);
  const hasSelection = selectedIndices.length > 0;
  const allSelected =
    items.length > 0 && selectedIndices.length === items.length;

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [contextMenu]);

  const handleChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(Array.from(e.target.files));
      e.target.value = "";
    }
  };

  const toggleSingleSelection = (idx) => {
    if (!onSelectionChange) return;
    const next = new Set(selectedIndices);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    lastClickedRef.current = idx;
    onSelectionChange(Array.from(next).sort((a, b) => a - b));
  };

  const handleItemClick = (e, idx) => {
    // Shift + Click: range select
    if (e.shiftKey && onSelectionChange) {
      e.preventDefault();
      const anchor =
        lastClickedRef.current !== null && lastClickedRef.current !== undefined
          ? lastClickedRef.current
          : activeIndex;
      const start = Math.min(anchor, idx);
      const end = Math.max(anchor, idx);
      const next = new Set(selectedIndices);
      for (let i = start; i <= end; i++) next.add(i);
      onSelectionChange(Array.from(next).sort((a, b) => a - b));
      onSelect(idx);
      return;
    }

    // Ctrl/Cmd + Click: toggle multi-select
    if ((e.ctrlKey || e.metaKey) && onSelectionChange) {
      e.preventDefault();
      toggleSingleSelection(idx);
      return;
    }

    lastClickedRef.current = idx;
    onSelect(idx);
  };

  const handleToggleSelectAll = () => {
    if (!onSelectionChange) return;
    if (allSelected) {
      onSelectionChange([]);
    } else {
      onSelectionChange(items.map((_, i) => i));
    }
  };

  const handleContextMenu = (e, idx) => {
    e.preventDefault();
    e.stopPropagation();
    const isInSelection = selectedSet.has(idx) && selectedIndices.length > 1;
    const menuW = 192;
    const menuH = isInSelection ? 210 : 96;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 8);
    setContextMenu({ x, y, index: idx });
  };

  const handleDragStart = (e, idx) => {
    setDragIndex(idx);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(idx));
  };

  const handleDragOver = (e, idx) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== idx) setDragOverIndex(idx);
  };

  const handleDrop = (e, toIdx) => {
    e.preventDefault();
    const fromIdx =
      dragIndex !== null
        ? dragIndex
        : parseInt(e.dataTransfer.getData("text/plain"), 10);
    setDragIndex(null);
    setDragOverIndex(null);
    if (!Number.isNaN(fromIdx) && fromIdx !== toIdx && onReorder) {
      onReorder(fromIdx, toIdx);
    }
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const menuIsBatch =
    contextMenu &&
    selectedSet.has(contextMenu.index) &&
    selectedIndices.length > 1;

  return (
    <aside className="bg-white border-t lg:border-t-0 lg:border-r border-zinc-200 flex lg:flex-col shrink-0 lg:w-56 w-full">
      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        accept="image/*"
        multiple
        webkitdirectory=""
        directory=""
        className="hidden"
        onChange={handleChange}
      />

      {/* Sidebar Header (desktop) */}
      <div className="hidden lg:flex flex-col gap-2 px-3 py-2.5 border-b border-zinc-100">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {t.imageList}
            </p>
            <p className="text-xs font-medium text-zinc-900 tabular-nums">
              {activeIndex + 1} / {items.length} {t.imageCountUnit}
            </p>
          </div>
          <div className="flex items-center gap-0.5">
            {items.length > 1 && onSelectionChange && (
              <button
                type="button"
                title={allSelected ? t.clear : t.selectAll}
                onClick={handleToggleSelectAll}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  hasSelection
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
                }`}
              >
                {allSelected ? (
                  <CheckSquare className="w-3.5 h-3.5" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              title={t.addImages}
              onClick={() => fileInputRef.current?.click()}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              title={t.addFolder}
              onClick={() => folderInputRef.current?.click()}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active Multi-Select Batch Action Bar */}
        {hasSelection ? (
          <div className="rounded-xl bg-zinc-950 text-white p-2 space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-semibold tabular-nums">
                {t.selectedCount(selectedIndices.length)}
              </span>
              <button
                type="button"
                title={t.clear}
                onClick={() => onSelectionChange?.([])}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1">
              <button
                type="button"
                title={t.applyToSelected}
                onClick={onApplyToSelected}
                className="h-7 rounded-lg bg-zinc-800 hover:bg-white hover:text-zinc-950 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={t.duplicateSelected}
                onClick={onDuplicateSelected}
                className="h-7 rounded-lg bg-zinc-800 hover:bg-white hover:text-zinc-950 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={isBgBusy}
                title={t.removeBgSelected}
                onClick={onRemoveBgSelected}
                className="h-7 rounded-lg bg-zinc-800 hover:bg-white hover:text-zinc-950 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={t.revertSelected}
                onClick={onRevertSelected}
                className="h-7 rounded-lg bg-zinc-800 hover:bg-white hover:text-zinc-950 flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={t.deleteSelected}
                onClick={onDeleteSelected}
                className="h-7 rounded-lg bg-zinc-800 hover:bg-white hover:text-zinc-950 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          items.length > 1 && (
            <p className="text-[10px] text-zinc-400 leading-tight">
              {t.multiSelectHint}
            </p>
          )
        )}
      </div>

      {/* Scrollable Thumbnail List */}
      <div className="flex lg:flex-col gap-2 p-2.5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto thin-scroll flex-1">
        {items.map((item, idx) => {
          const isActive = idx === activeIndex;
          const isSelected = selectedSet.has(idx);
          const modified = isStateModified(item.edit);
          const isDragging = dragIndex === idx;
          const isDragOver = dragOverIndex === idx && dragIndex !== idx;

          return (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => handleDragStart(e, idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDragLeave={() => {
                if (dragOverIndex === idx) setDragOverIndex(null);
              }}
              onDrop={(e) => handleDrop(e, idx)}
              onDragEnd={handleDragEnd}
              onClick={(e) => handleItemClick(e, idx)}
              onContextMenu={(e) => handleContextMenu(e, idx)}
              role="button"
              tabIndex={0}
              title={t.dragToReorder}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") onSelect(idx);
              }}
              className={`group relative shrink-0 lg:w-full w-20 rounded-xl overflow-hidden border transition-all duration-200 cursor-grab active:cursor-grabbing ${
                isDragging ? "opacity-40 scale-95" : "opacity-100"
              } ${
                isDragOver
                  ? "ring-2 ring-zinc-950 border-zinc-950 translate-y-0.5"
                  : isSelected
                    ? "border-zinc-950 ring-2 ring-zinc-950/25 bg-zinc-100 shadow-sm"
                    : isActive
                      ? "border-zinc-950 ring-1 ring-zinc-950/15 bg-zinc-50 shadow-sm"
                      : "border-zinc-200 hover:border-zinc-400 bg-white"
              }`}
            >
              {/* Thumbnail Image */}
              <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden pointer-events-none">
                <img
                  src={item.url}
                  alt={item.name}
                  draggable={false}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Index badge */}
                <span
                  className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums leading-none ${
                    isActive || isSelected
                      ? "bg-zinc-950 text-white"
                      : "bg-white/90 text-zinc-800 backdrop-blur-xs"
                  }`}
                >
                  {idx + 1}
                </span>

                {/* Modified status dot & PNG badge */}
                {(modified || item.bgRemoved) && (
                  <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1">
                    {modified && (
                      <span
                        title={t.edited}
                        className="w-4 h-4 rounded-full bg-zinc-950 text-white flex items-center justify-center shadow-sm"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    {item.bgRemoved && (
                      <span
                        title={t.bgRemovedBadge}
                        className="px-1.5 py-0.5 rounded-md bg-white/95 text-zinc-900 border border-zinc-300 text-[8px] font-bold uppercase leading-none shadow-xs"
                      >
                        PNG
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Multi-select Checkbox button (top-right) */}
              {items.length > 1 && onSelectionChange && (
                <button
                  type="button"
                  title={isSelected ? t.clear : t.selectMode}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSingleSelection(idx);
                  }}
                  className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? "bg-zinc-950 border-zinc-950 text-white opacity-100"
                      : hasSelection
                        ? "bg-white/95 border-zinc-400 text-transparent hover:border-zinc-950 opacity-100"
                        : "bg-white/90 border-zinc-300 text-transparent hover:border-zinc-950 opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </button>
              )}

              {/* Filename caption (desktop) */}
              <div className="hidden lg:block px-2 py-1.5">
                <p className="text-[11px] font-mono font-medium text-zinc-900 truncate">
                  {formatOutputFilename(
                    item.name,
                    item.edit.filenameTemplate !== null
                      ? item.edit.filenameTemplate
                      : globalTemplate,
                    exportFormat,
                    idx
                  )}
                </p>
                <p className="text-[10px] text-zinc-400 tabular-nums">
                  {item.edit.aspectRatio}
                  {item.edit.rotate90 !== 0 ? ` · ${item.edit.rotate90}°` : ""}
                </p>
              </div>
            </div>
          );
        })}

        {/* Mobile quick add button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="lg:hidden shrink-0 w-16 aspect-[4/3] rounded-xl border border-dashed border-zinc-300 text-zinc-500 hover:border-zinc-950 hover:text-zinc-950 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span className="text-[10px]">{t.addShort}</span>
        </button>
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-50 w-48 rounded-xl border border-zinc-200 bg-white shadow-xl py-1.5"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {menuIsBatch ? (
            <>
              <div className="px-3 py-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
                {t.selectedCount(selectedIndices.length)}
              </div>
              <button
                type="button"
                onClick={() => {
                  onApplyToSelected?.();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-zinc-600" />
                <span>{t.applyToSelected}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicateSelected?.();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-zinc-600" />
                <span>{t.duplicateSelected}</span>
              </button>
              <button
                type="button"
                disabled={isBgBusy}
                onClick={() => {
                  onRemoveBgSelected?.();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer disabled:opacity-40"
              >
                <Eraser className="w-3.5 h-3.5 text-zinc-600" />
                <span>{t.removeBgSelected}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRevertSelected?.();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-zinc-600" />
                <span>{t.revertSelected}</span>
              </button>
              <div className="my-1 border-t border-zinc-100" />
              <button
                type="button"
                onClick={() => {
                  onDeleteSelected?.();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-950 hover:text-white transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.deleteSelected}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onDuplicate?.(contextMenu.index);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-zinc-600" />
                <span>{t.duplicateImage}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemove?.(contextMenu.index);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-950 hover:text-white transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.deleteImage}</span>
              </button>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
