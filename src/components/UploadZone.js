"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Images, FolderOpen, UploadCloud } from "lucide-react";
import LanguageToggle from "@/components/LanguageToggle";
import { TRANSLATIONS } from "@/lib/i18n";

export default function UploadZone({ onFilesSelected, lang, onLangChange }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.th;
  const singleRef = useRef(null);
  const multiRef = useRef(null);
  const folderRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(Array.from(e.target.files));
      e.target.value = "";
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(Array.from(e.dataTransfer.files));
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-6 py-12 bg-zinc-50">
      {/* Top-right Language Toggle */}
      <div className="absolute top-5 right-5 sm:top-6 sm:right-6">
        <LanguageToggle lang={lang} onChange={onLangChange} />
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={singleRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={multiRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={folderRef}
        type="file"
        accept="image/*"
        multiple
        webkitdirectory=""
        directory=""
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="w-full max-w-2xl">
        {/* Brand Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-zinc-950 text-white mb-5 shadow-sm">
            <span className="text-sm font-bold tracking-tighter">C.</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-950 mb-3">
            CROP<span className="text-zinc-400">.</span>
          </h1>
          <p className="text-sm sm:text-base text-zinc-500 max-w-md mx-auto leading-relaxed">
            {t.tagline}
          </p>
        </div>

        {/* Dropzone Card */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-3xl border-2 border-dashed p-8 sm:p-12 text-center transition-all duration-300 ease-out bg-white ${
            isDragging
              ? "border-zinc-950 bg-zinc-100 scale-[1.01] shadow-lg"
              : "border-zinc-200 hover:border-zinc-400 shadow-sm"
          }`}
        >
          <div
            className={`mx-auto mb-5 w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-300 ${
              isDragging
                ? "bg-zinc-950 text-white scale-110"
                : "bg-zinc-100 text-zinc-700"
            }`}
          >
            <UploadCloud className="w-7 h-7 stroke-[1.5]" />
          </div>

          <p className="text-base font-medium text-zinc-900 mb-1">
            {t.dropTitle}
          </p>
          <p className="text-xs text-zinc-400 mb-8">
            {t.dropSubtitle}
          </p>

          {/* 3 Upload Mode Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto">
            <button
              type="button"
              onClick={() => singleRef.current?.click()}
              className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-4 text-zinc-800 transition-all duration-200 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
            >
              <ImageIcon className="w-5 h-5 stroke-[1.75] transition-transform duration-200 group-hover:scale-110" />
              <span className="text-xs font-medium">{t.btnSingle}</span>
            </button>

            <button
              type="button"
              onClick={() => multiRef.current?.click()}
              className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-4 text-zinc-800 transition-all duration-200 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
            >
              <Images className="w-5 h-5 stroke-[1.75] transition-transform duration-200 group-hover:scale-110" />
              <span className="text-xs font-medium">{t.btnMulti}</span>
            </button>

            <button
              type="button"
              onClick={() => folderRef.current?.click()}
              className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-zinc-950 bg-zinc-950 px-4 py-4 text-white transition-all duration-200 hover:bg-zinc-800 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer shadow-sm"
            >
              <FolderOpen className="w-5 h-5 stroke-[1.75] transition-transform duration-200 group-hover:scale-110" />
              <span className="text-xs font-medium">{t.btnFolder}</span>
            </button>
          </div>
        </div>

        {/* Minimal Feature Pills */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-zinc-500">
          {[
            "ORIGINAL · FREEFORM · SQUARE",
            "16:9 · 5:4 · 7:5 · 4:3 · 5:3 · 3:2",
            "Perspective V/H",
            "Batch ZIP Export",
            "Custom Filename Format",
          ].map((label) => (
            <span
              key={label}
              className="px-3 py-1 rounded-full bg-white border border-zinc-200 text-zinc-600"
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
