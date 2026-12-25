"use client";

import { useState, useEffect, useMemo } from "react";
import { X, Check, RotateCcw } from "lucide-react";
import {
  indicesToRangeString,
  isStateModified,
  parseSelectionRange,
} from "@/lib/imageUtils";
import { TRANSLATIONS } from "@/lib/i18n";

export default function RevertModal({
  isOpen,
  onClose,
  items,
  activeIndex,
  onConfirmRevert,
  lang,
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.th;
  const [scope, setScope] = useState("current"); // "current" | "custom" | "all"
  const [rangeText, setRangeText] = useState("");
  const [customIndices, setCustomIndices] = useState([]);

  const editedIndices = useMemo(
    () =>
      items
        .map((it, idx) => (isStateModified(it.edit) ? idx : -1))
        .filter((i) => i !== -1),
    [items]
  );

  useEffect(() => {
    if (isOpen) {
      const initial = editedIndices.length > 0 ? editedIndices : [activeIndex];
      setCustomIndices(initial);
      setRangeText(indicesToRangeString(initial));
      setScope(items.length === 1 ? "current" : "custom");
    }
  }, [isOpen, activeIndex, items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const targetIndices = useMemo(() => {
    if (scope === "current") return [activeIndex];
    if (scope === "all") return items.map((_, i) => i);
    return customIndices.filter((i) => i >= 0 && i < items.length);
  }, [scope, activeIndex, items, customIndices]);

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

  const handleConfirm = () => {
    if (targetIndices.length === 0) return;
    onConfirmRevert(targetIndices);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] bg-white rounded-2xl shadow-2xl border border-zinc-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                {t.revertModalTitle}
              </h2>
              <p className="text-[11px] text-zinc-500">
                {t.revertModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto thin-scroll">
          {/* Scope Selector */}
          <div className="grid grid-cols-3 gap-2">
            {[
              {
                id: "current",
                title: t.revertScopeCurrent,
                sub: t.scopeCurrentSub(activeIndex + 1),
              },
              {
                id: "custom",
                title: t.revertScopeCustom,
                sub: t.scopeCustomSub(customIndices.length),
              },
              {
                id: "all",
                title: t.revertScopeAll,
                sub: t.scopeAllSub(items.length),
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

          {/* Custom Selection */}
          {scope === "custom" && (
            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-[11px] font-medium text-zinc-700">
                    {t.rangeLabel}
                  </label>
                  <div className="flex items-center gap-2 text-[10px]">
                    {editedIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomIndices(editedIndices);
                          setRangeText(indicesToRangeString(editedIndices));
                        }}
                        className="text-zinc-800 font-medium hover:text-zinc-950 underline cursor-pointer"
                      >
                        {t.selectEditedOnly}
                      </button>
                    )}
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

              {/* Thumbnail Grid */}
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-44 overflow-y-auto thin-scroll pr-1">
                {items.map((it, idx) => {
                  const selected = customIndices.includes(idx);
                  const modified = isStateModified(it.edit);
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
                      {modified && (
                        <span
                          title={t.edited}
                          className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-white ring-1 ring-zinc-950"
                        />
                      )}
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

          {/* Status Summary */}
          <p className="text-[11px] text-zinc-500">
            {t.editedCountLabel(editedIndices.length)} / {items.length}
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-100 bg-zinc-50/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={targetIndices.length === 0}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800 transition-all duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {t.confirmRevert} ({targetIndices.length})
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
