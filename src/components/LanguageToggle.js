"use client";

export default function LanguageToggle({ lang, onChange, className = "" }) {
  return (
    <div
      className={`inline-flex items-center rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 select-none ${className}`}
      role="group"
      aria-label="Language switch"
    >
      {["TH", "EN"].map((code) => {
        const value = code.toLowerCase();
        const active = lang === value;
        return (
          <button
            key={code}
            type="button"
            onClick={() => onChange(value)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold tracking-wider transition-all duration-200 cursor-pointer ${
              active
                ? "bg-zinc-950 text-white shadow-xs"
                : "text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
