"use client";

import { useState, useMemo, useEffect } from "react";
import { X, Download, Check, Loader2, FolderArchive } from "lucide-react";
import JSZip from "jszip";
import {
  deduplicateFilename,
  exportCroppedBlob,
  formatOutputFilename,
  indicesToRangeString,
  parseSelectionRange,
} from "@/lib/imageUtils";
import { TRANSLATIONS } from "@/lib/i18n";

export default function ExportModal({
  isOpen,
  onClose,
  items,
  activeIndex,
  preselectedIndices = [],
  globalTemplate,
  exportFormat,
  onExportFormatChange,
  lang,
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.th;
  const [scope, setScope] = useState("all"); // "current" | "all" | "custom"
  const [rangeText, setRangeText] = useState("");
  const [customIndices, setCustomIndices] = useState([]);
  const [quality, setQuality] = useState(92);
  const [zipName, setZipName] = useState("cropped_images");
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (isOpen) {
      const hasPre =
        Array.isArray(preselectedIndices) && preselectedIndices.length > 0;
      const initial = hasPre
        ? preselectedIndices.filter((i) => i >= 0 && i < items.length)
        : items.map((_, i) => i);
      setCustomIndices(initial);
      setRangeText(indicesToRangeString(initial));
      if (hasPre) setScope("custom");
      setErrorMsg("");
      setIsExporting(false);
      setProgress({ current: 0, total: 0 });
    }
  }, [isOpen, items.length, preselectedIndices]);

  const targetIndices = useMemo(() => {
    if (scope === "current") return [activeIndex];
    if (scope === "all") return items.map((_, i) => i);
    return customIndices.filter((i) => i >= 0 && i < items.length);
  }, [scope, activeIndex, items, customIndices]);

  const previewFilenames = useMemo(() => {
    const used = new Set();
    return targetIndices.map((idx) => {
      const it = items[idx];
      const tpl =
        it.edit.filenameTemplate !== null
          ? it.edit.filenameTemplate
          : globalTemplate;
      const raw = formatOutputFilename(it.name, tpl, exportFormat, idx);
      return { idx, name: deduplicateFilename(raw, used) };
    });
  }, [targetIndices, items, globalTemplate, exportFormat]);

  if (!isOpen) return null;

  const handleRangeChange = (val) => {
    setRangeText(val);
    setCustomIndices(parseSelectionRange(val, items.length));
  };

  const toggleIndex = (idx) => {
    setCustomIndices((prev) => {
      const next = prev.includes(idx)
        ? prev.filter((i) => i !== idx)
        : [...prev, idx].sort((a, b) => a - b);
      setRangeText(indicesToRangeString(next));
      return next;
    });
  };

  const handleExport = async () => {
    if (targetIndices.length === 0) {
      setErrorMsg(t.errorSelectOne);
      return;
    }

    setErrorMsg("");
    setIsExporting(true);
    setProgress({ current: 0, total: targetIndices.length });

    try {
      const zip = new JSZip();
      const used = new Set();

      for (let i = 0; i < targetIndices.length; i++) {
        const idx = targetIndices[i];
        const it = items[idx];
        const tpl =
          it.edit.filenameTemplate !== null
            ? it.edit.filenameTemplate
            : globalTemplate;
        const rawName = formatOutputFilename(it.name, tpl, exportFormat, idx);
        const finalName = deduplicateFilename(rawName, used);

        const blob = await exportCroppedBlob(it, {
          format: exportFormat,
          quality: quality / 100,
        });
        zip.file(finalName, blob);
        setProgress({ current: i + 1, total: targetIndices.length });
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      const safeZipName = (zipName.trim() || "cropped_images").replace(
        /[<>:"/\\|?*]+/g,
        "_"
      );
      a.href = url;
      a.download = safeZipName.endsWith(".zip")
        ? safeZipName
        : `${safeZipName}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);

      setIsExporting(false);
      onClose();
    } catch (err) {
      setErrorMsg(t.errorZipFailed);
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => !isExporting && onClose()}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-zinc-200 flex flex-col overflow-hidden transition-all duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center">
              <FolderArchive className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                {t.exportZipTitle}
              </h2>
              <p className="text-[11px] text-zinc-500">
                {t.exportZipSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto thin-scroll">
          {/* Scope Selection */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              {t.selectScope}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  id: "current",
                  title: t.scopeCurrent,
                  sub: t.scopeCurrentSub(activeIndex + 1),
                },
                {
                  id: "all",
                  title: t.scopeAll,
                  sub: t.scopeAllSub(items.length),
                },
                {
                  id: "custom",
                  title: t.scopeCustom,
                  sub: t.scopeCustomSub(customIndices.length),
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-all duration-200 cursor-pointer ${
                    scope === opt.id
                      ? "bg-zinc-950 text-white border-zinc-950 shadow-sm"
                      : "bg-white text-zinc-800 border-zinc-200 hover:border-zinc-400"
                  }`}
                >
                  <p className="text-xs font-medium">{opt.title}</p>
                  <p
                    className={`text-[10px] tabular-nums ${
                      scope === opt.id ? "text-zinc-300" : "text-zinc-400"
                    }`}
                  >
                    {opt.sub}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Selection UI */}
          {scope === "custom" && (
            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-zinc-700">
                    {t.rangeLabel}
                  </label>
                  <div className="flex items-center gap-2 text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        const all = items.map((_, i) => i);
                        setCustomIndices(all);
                        setRangeText(indicesToRangeString(all));
                      }}
                      className="text-zinc-600 hover:text-zinc-950 underline cursor-pointer"
                    >
                      {t.selectAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomIndices([]);
                        setRangeText("");
                      }}
                      className="text-zinc-600 hover:text-zinc-950 underline cursor-pointer"
                    >
                      {t.clear}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={rangeText}
                  onChange={(e) => handleRangeChange(e.target.value)}
                  placeholder={t.rangePlaceholder}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-mono text-zinc-900 focus:outline-none focus:border-zinc-950"
                />
              </div>

              {/* Clickable Thumbnail Chips */}
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-36 overflow-y-auto thin-scroll pr-1">
                {items.map((it, idx) => {
                  const selected = customIndices.includes(idx);
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => toggleIndex(idx)}
                      className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        selected
                          ? "border-zinc-950 ring-1 ring-zinc-950/20"
                          : "border-transparent opacity-50 hover:opacity-80"
                      }`}
                    >
                      <img
                        src={it.url}
                        alt={it.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/70 text-white text-[9px] font-semibold tabular-nums">
                        {idx + 1}
                      </span>
                      {selected && (
                        <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-zinc-950 text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* File Format & Quality */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                {t.fileFormat}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {["jpg", "png"].map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onExportFormatChange(fmt)}
                    className={`py-2 rounded-lg text-xs font-semibold uppercase border transition-all cursor-pointer ${
                      exportFormat === fmt
                        ? "bg-zinc-950 text-white border-zinc-950"
                        : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
                    }`}
                  >
                    .{fmt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                {t.zipFilename}
              </label>
              <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 focus-within:border-zinc-950 focus-within:bg-white transition-all">
                <input
                  type="text"
                  value={zipName}
                  onChange={(e) => setZipName(e.target.value)}
                  className="w-full bg-transparent text-xs text-zinc-900 focus:outline-none"
                />
                <span className="text-xs text-zinc-400 font-mono">.zip</span>
              </div>
            </div>
          </div>

          {exportFormat === "jpg" &&
            targetIndices.some((i) => items[i]?.bgRemoved) && (
              <div className="rounded-xl border border-zinc-300 bg-zinc-100 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-zinc-800">
                <span>{t.bgPngHint}</span>
                <button
                  type="button"
                  onClick={() => onExportFormatChange("png")}
                  className="shrink-0 px-2.5 py-1 rounded-md bg-zinc-950 text-white text-[10px] font-semibold cursor-pointer hover:bg-zinc-800 transition-colors"
                >
                  .PNG
                </button>
              </div>
            )}

          {exportFormat === "jpg" && (
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="font-medium text-zinc-600">
                  {t.jpgQuality}
                </span>
                <span className="font-semibold text-zinc-950 tabular-nums">
                  {quality}%
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="100"
                step="1"
                value={quality}
                onChange={(e) => setQuality(parseInt(e.target.value, 10))}
                className="mono-slider"
              />
            </div>
          )}

          {/* Filename Preview List */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
              {t.zipPreviewTitle(previewFilenames.length)}
            </p>
            <div className="max-h-32 overflow-y-auto thin-scroll rounded-xl border border-zinc-200 bg-zinc-50 divide-y divide-zinc-200/70">
              {previewFilenames.length === 0 ? (
                <p className="px-3 py-4 text-xs text-zinc-400 text-center">
                  {t.noImagesSelected}
                </p>
              ) : (
                previewFilenames.map(({ idx, name }) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-1.5 text-[11px]"
                  >
                    <span className="text-zinc-400 tabular-nums w-7 shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="font-mono text-zinc-800 truncate flex-1">
                      {name}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-zinc-900 bg-zinc-100 border border-zinc-300 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-100 bg-zinc-50/70 flex items-center justify-between gap-3">
          <div className="text-[11px] text-zinc-500 tabular-nums">
            {isExporting
              ? t.processingProgress(progress.current, progress.total)
              : t.readyToExport(targetIndices.length)}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer disabled:opacity-40"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              disabled={isExporting || targetIndices.length === 0}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800 transition-all duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t.creatingZip}
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  {t.downloadZip}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
