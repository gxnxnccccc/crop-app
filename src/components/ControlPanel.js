"use client";

import { useState } from "react";
import {
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  RefreshCcw,
  Lock,
  Unlock,
  Layers,
  Grid3X3,
  Eraser,
  Loader2,
  Undo2,
  Check,
} from "lucide-react";
import {
  ASPECT_RATIOS,
  FILENAME_PRESETS,
  formatOutputFilename,
  parseSelectionRange,
} from "@/lib/imageUtils";
import { TRANSLATIONS } from "@/lib/i18n";

export default function ControlPanel({
  item,
  itemIndex,
  globalTemplate,
  onGlobalTemplateChange,
  exportFormat,
  onExportFormatChange,
  showGrid,
  onToggleGrid,
  onUpdateEdit,
  onSelectAspectRatio,
  onRotate90,
  onResetCurrent,
  onApplyToAll,
  totalItems,
  selectedIndices = [],
  onApplyFilenameToIndices,
  lang,
  bgModel,
  onBgModelChange,
  bgStatus,
  onRemoveBgCurrent,
  onRemoveBgAll,
  onToggleBgRemoved,
}) {
  const [fnRange, setFnRange] = useState("");
  if (!item) return null;
  const t = TRANSLATIONS[lang] || TRANSLATIONS.th;
  const edit = item.edit;
  const activeTemplate =
    edit.filenameTemplate !== null ? edit.filenameTemplate : globalTemplate;
  const previewName = formatOutputFilename(
    item.name,
    activeTemplate,
    exportFormat,
    itemIndex
  );

  return (
    <aside className="w-full lg:w-80 shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-zinc-200 flex flex-col overflow-y-auto thin-scroll">
      <div className="p-4 space-y-6">
        {/* Aspect Ratio Section */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {t.cropRatio}
            </h3>
            <button
              type="button"
              onClick={onToggleGrid}
              title={t.toggleGrid}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                showGrid
                  ? "bg-zinc-950 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              <Grid3X3 className="w-3 h-3" />
              Grid
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {ASPECT_RATIOS.map((preset) => {
              const active = edit.aspectRatio === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectAspectRatio(preset.id)}
                  className={`px-2 py-2 rounded-lg text-[11px] font-medium tracking-wide border transition-all duration-200 cursor-pointer ${
                    active
                      ? "bg-zinc-950 text-white border-zinc-950 shadow-sm"
                      : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Output Size */}
        <section className="pt-4 border-t border-zinc-100">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {t.outputSize}
            </h3>
            <button
              type="button"
              onClick={() =>
                onUpdateEdit({ lockOutputRatio: !edit.lockOutputRatio })
              }
              title={t.lockRatioTitle}
              className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                edit.lockOutputRatio
                  ? "text-zinc-950 bg-zinc-100"
                  : "text-zinc-400 hover:text-zinc-700"
              }`}
            >
              {edit.lockOutputRatio ? (
                <Lock className="w-3 h-3" />
              ) : (
                <Unlock className="w-3 h-3" />
              )}
              {edit.lockOutputRatio ? t.locked : t.free}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">
                {t.widthLabel}
              </label>
              <input
                type="number"
                min="1"
                placeholder="Auto"
                value={edit.outputWidth}
                onChange={(e) => {
                  const val = e.target.value;
                  if (edit.lockOutputRatio && val !== "") {
                    const num = parseInt(val, 10);
                    if (!Number.isNaN(num) && num > 0) {
                      const ratio =
                        (edit.crop.w * edit.origWidth) /
                        Math.max(1, edit.crop.h * edit.origHeight);
                      onUpdateEdit({
                        outputWidth: val,
                        outputHeight: String(Math.max(1, Math.round(num / ratio))),
                      });
                      return;
                    }
                  }
                  onUpdateEdit({ outputWidth: val });
                }}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:bg-white transition-all tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">
                {t.heightLabel}
              </label>
              <input
                type="number"
                min="1"
                placeholder="Auto"
                value={edit.outputHeight}
                onChange={(e) => {
                  const val = e.target.value;
                  if (edit.lockOutputRatio && val !== "") {
                    const num = parseInt(val, 10);
                    if (!Number.isNaN(num) && num > 0) {
                      const ratio =
                        (edit.crop.w * edit.origWidth) /
                        Math.max(1, edit.crop.h * edit.origHeight);
                      onUpdateEdit({
                        outputHeight: val,
                        outputWidth: String(Math.max(1, Math.round(num * ratio))),
                      });
                      return;
                    }
                  }
                  onUpdateEdit({ outputHeight: val });
                }}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:bg-white transition-all tabular-nums"
              />
            </div>
          </div>
          {(edit.outputWidth || edit.outputHeight) && (
            <button
              type="button"
              onClick={() => onUpdateEdit({ outputWidth: "", outputHeight: "" })}
              className="mt-1.5 text-[10px] text-zinc-500 hover:text-zinc-950 underline underline-offset-2 cursor-pointer"
            >
              {t.useActualCropSize}
            </button>
          )}
        </section>

        {/* Rotate & Perspective Depth Section */}
        <section className="pt-4 border-t border-zinc-100 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {t.rotateAndDepth}
            </h3>
            <button
              type="button"
              onClick={onResetCurrent}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-zinc-500 hover:text-zinc-950 transition-colors cursor-pointer"
            >
              <RefreshCcw className="w-3 h-3" />
              {t.reset}
            </button>
          </div>

          {/* 90 deg & Flip buttons */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => onRotate90(-90)}
              title={t.rotateLeft90}
              className="flex items-center justify-center py-2 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-all duration-200 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onRotate90(90)}
              title={t.rotateRight90}
              className="flex items-center justify-center py-2 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-all duration-200 cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateEdit({ flipH: !edit.flipH })}
              title={t.flipH}
              className={`flex items-center justify-center py-2 rounded-lg border transition-all duration-200 cursor-pointer ${
                edit.flipH
                  ? "bg-zinc-950 text-white border-zinc-950"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              <FlipHorizontal2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateEdit({ flipV: !edit.flipV })}
              title={t.flipV}
              className={`flex items-center justify-center py-2 rounded-lg border transition-all duration-200 cursor-pointer ${
                edit.flipV
                  ? "bg-zinc-950 text-white border-zinc-950"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              <FlipVertical2 className="w-4 h-4" />
            </button>
          </div>

          {/* Fine Rotation Slider */}
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-zinc-600 font-medium">{t.fineRotate}</span>
              <button
                type="button"
                onClick={() => onUpdateEdit({ fineAngle: 0 })}
                className="text-zinc-900 font-semibold tabular-nums hover:underline cursor-pointer"
              >
                {edit.fineAngle > 0 ? `+${edit.fineAngle}` : edit.fineAngle}°
              </button>
            </div>
            <input
              type="range"
              min="-45"
              max="45"
              step="0.5"
              value={edit.fineAngle}
              onChange={(e) =>
                onUpdateEdit({ fineAngle: parseFloat(e.target.value) })
              }
              className="mono-slider"
            />
          </div>

          {/* Vertical Depth (Perspective V) */}
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-zinc-600 font-medium">{t.depthVertical}</span>
              <button
                type="button"
                onClick={() => onUpdateEdit({ perspectiveV: 0 })}
                className="text-zinc-900 font-semibold tabular-nums hover:underline cursor-pointer"
              >
                {edit.perspectiveV > 0 ? `+${edit.perspectiveV}` : edit.perspectiveV}°
              </button>
            </div>
            <input
              type="range"
              min="-45"
              max="45"
              step="0.5"
              value={edit.perspectiveV}
              onChange={(e) =>
                onUpdateEdit({ perspectiveV: parseFloat(e.target.value) })
              }
              className="mono-slider"
            />
          </div>

          {/* Horizontal Depth (Perspective H) */}
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-zinc-600 font-medium">{t.depthHorizontal}</span>
              <button
                type="button"
                onClick={() => onUpdateEdit({ perspectiveH: 0 })}
                className="text-zinc-900 font-semibold tabular-nums hover:underline cursor-pointer"
              >
                {edit.perspectiveH > 0 ? `+${edit.perspectiveH}` : edit.perspectiveH}°
              </button>
            </div>
            <input
              type="range"
              min="-45"
              max="45"
              step="0.5"
              value={edit.perspectiveH}
              onChange={(e) =>
                onUpdateEdit({ perspectiveH: parseFloat(e.target.value) })
              }
              className="mono-slider"
            />
          </div>
        </section>

        {/* Filename Format & Extension */}
        <section className="pt-4 border-t border-zinc-100 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {t.filenameFormat}
            </h3>
            <span className="text-[10px] text-zinc-400">
              {t.useNameToken}
            </span>
          </div>

          {/* Mode Toggle: Per-image vs Global */}
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => onUpdateEdit({ filenameTemplate: null })}
              className={`flex-1 text-[10px] font-medium py-1 rounded-md transition-all cursor-pointer ${
                edit.filenameTemplate === null
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {t.modeGlobal}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateEdit({
                  filenameTemplate:
                    edit.filenameTemplate !== null
                      ? edit.filenameTemplate
                      : globalTemplate,
                })
              }
              className={`flex-1 text-[10px] font-medium py-1 rounded-md transition-all cursor-pointer ${
                edit.filenameTemplate !== null
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {t.modePerImage}
            </button>
          </div>

          <input
            type="text"
            value={activeTemplate}
            onChange={(e) => {
              const val = e.target.value;
              if (edit.filenameTemplate !== null) {
                onUpdateEdit({ filenameTemplate: val });
              } else {
                onGlobalTemplateChange(val);
              }
            }}
            placeholder="{name}_cropped"
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-mono text-zinc-900 focus:outline-none focus:border-zinc-950 focus:bg-white transition-all"
          />

          {/* Quick preset pills */}
          <div className="flex flex-wrap gap-1.5">
            {FILENAME_PRESETS.map((preset) => {
              const isSelected = activeTemplate === preset.template;
              return (
                <button
                  key={preset.template}
                  type="button"
                  onClick={() => {
                    if (edit.filenameTemplate !== null) {
                      onUpdateEdit({ filenameTemplate: preset.template });
                    } else {
                      onGlobalTemplateChange(preset.template);
                    }
                  }}
                  className={`px-2 py-1 rounded-md text-[10px] font-medium border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-zinc-950 text-white border-zinc-950"
                      : "bg-zinc-50 text-zinc-600 border-zinc-200 hover:border-zinc-400"
                  }`}
                >
                  {preset.template === "{name}" ? t.presetOriginal : preset.label}
                </button>
              );
            })}
          </div>

          {/* Live Output Preview */}
          <div className="rounded-lg bg-zinc-50 border border-zinc-200/80 px-3 py-2">
            <p className="text-[10px] text-zinc-400 mb-0.5">{t.filenamePreview}</p>
            <p className="text-xs font-mono font-medium text-zinc-900 break-all">
              {previewName}
            </p>
          </div>

          {/* Direct Apply Filename Format to Selected / Range */}
          {totalItems > 1 && onApplyFilenameToIndices && (
            <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-2.5">
              {selectedIndices.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onApplyFilenameToIndices(selectedIndices, activeTemplate)
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-950 text-white px-3 py-1.5 text-[11px] font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {t.applyFilenameToSelected(selectedIndices.length)}
                  </span>
                </button>
              )}

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={fnRange}
                  onChange={(e) => setFnRange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const idxs = parseSelectionRange(fnRange, totalItems);
                      if (idxs.length > 0) {
                        onApplyFilenameToIndices(idxs, activeTemplate);
                      }
                    }
                  }}
                  placeholder={t.applyFilenameRangePlaceholder}
                  className="flex-1 min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-mono text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950"
                />
                <button
                  type="button"
                  disabled={parseSelectionRange(fnRange, totalItems).length === 0}
                  onClick={() => {
                    const idxs = parseSelectionRange(fnRange, totalItems);
                    if (idxs.length > 0) {
                      onApplyFilenameToIndices(idxs, activeTemplate);
                    }
                  }}
                  className="shrink-0 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[10px] font-medium text-zinc-800 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {t.applyFilenameToRange}
                </button>
              </div>
            </div>
          )}

          {/* File Format Toggle */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] font-medium text-zinc-600">
              {t.defaultExt}
            </span>
            <div className="inline-flex rounded-lg border border-zinc-200 p-0.5 bg-zinc-100">
              {["jpg", "png"].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onExportFormatChange(fmt)}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold uppercase transition-all cursor-pointer ${
                    exportFormat === fmt
                      ? "bg-zinc-950 text-white shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900"
                  }`}
                >
                  .{fmt}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Apply to all images helper */}
        {totalItems > 1 && (
          <section className="pt-4 border-t border-zinc-100">
            <button
              type="button"
              onClick={onApplyToAll}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-all duration-200 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              {t.applyToAllFull}
            </button>
          </section>
        )}

        {/* IMG.LY Background Removal Section */}
        <section className="pt-4 border-t border-zinc-100 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              {t.bgRemovalTitle}
            </h3>
            {item.bgRemoved && (
              <span className="px-1.5 py-0.5 rounded-md bg-zinc-950 text-white text-[9px] font-semibold uppercase tracking-wide">
                {t.bgRemovedBadge}
              </span>
            )}
          </div>

          {/* Model Selector */}
          <div className="grid grid-cols-3 gap-1 bg-zinc-100 p-1 rounded-lg">
            {[
              { id: "isnet_quint8", label: t.bgModelFast },
              { id: "isnet_fp16", label: t.bgModelBalanced },
              { id: "isnet", label: t.bgModelQuality },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={bgStatus?.active}
                onClick={() => onBgModelChange(m.id)}
                className={`py-1 px-1 rounded-md text-[10px] font-medium transition-all cursor-pointer disabled:opacity-50 ${
                  bgModel === m.id
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Progress Bar */}
          {bgStatus?.active && (
            <div className="space-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5">
              <div className="flex items-center justify-between text-[10px] text-zinc-700">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {bgStatus.label || t.bgRemoving}
                </span>
                <span className="font-semibold tabular-nums">
                  {bgStatus.percent}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-zinc-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-zinc-950 transition-all duration-200 rounded-full"
                  style={{ width: `${bgStatus.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-1.5">
            {item.bgRemovedUrl ? (
              <button
                type="button"
                disabled={bgStatus?.active}
                onClick={onToggleBgRemoved}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 transition-all duration-200 cursor-pointer disabled:opacity-40"
              >
                <Undo2 className="w-3.5 h-3.5" />
                {item.bgRemoved ? t.restoreBgBtn : t.useBgRemovedBtn}
              </button>
            ) : null}

            <button
              type="button"
              disabled={bgStatus?.active}
              onClick={onRemoveBgCurrent}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-zinc-950 text-white px-3 py-2.5 text-xs font-medium hover:bg-zinc-800 transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
            >
              {bgStatus?.active ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Eraser className="w-3.5 h-3.5" />
              )}
              {bgStatus?.active ? t.bgRemoving : t.removeBgBtn}
            </button>

            {totalItems > 1 && (
              <button
                type="button"
                disabled={bgStatus?.active}
                onClick={onRemoveBgAll}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-all duration-200 cursor-pointer disabled:opacity-40"
              >
                <Eraser className="w-3.5 h-3.5" />
                {t.removeBgAllBtn} ({totalItems})
              </button>
            )}
          </div>

          {item.bgRemoved && exportFormat === "jpg" && (
            <p className="text-[10px] text-zinc-500 leading-relaxed">
              {t.bgPngHint}
            </p>
          )}

          {bgStatus?.error && (
            <div className="rounded-lg border border-zinc-300 bg-zinc-100 p-2.5 text-[10px] text-zinc-800 break-words leading-relaxed font-mono">
              {bgStatus.error}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
