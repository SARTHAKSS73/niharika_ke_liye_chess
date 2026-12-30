"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import { TEACHING_PRESETS, fenToPositionState } from "@/lib/chess";
import type { TeachingPreset } from "@/lib/types";

interface FenModalProps {
  isOpen: boolean;
  currentFen: string;
  onClose: () => void;
  onLoadFen: (fen: string) => void;
  onLoadPreset: (preset: TeachingPreset) => void;
}

export function FenModal({
  isOpen,
  currentFen,
  onClose,
  onLoadFen,
  onLoadPreset,
}: FenModalProps) {
  const [fenInput, setFenInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentFen);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = currentFen;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = fenToPositionState(fenInput);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    onLoadFen(fenInput.trim());
    setFenInput("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fen-modal-title"
    >
      <div
        className="animate-subtle-pop w-full max-w-lg rounded-2xl border border-white/15 bg-[#151c24] p-5 shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div>
            <h2 id="fen-modal-title" className="text-base font-semibold text-[#f2efe9]">
              FEN Import / Export &amp; Teaching Setups
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Load any puzzle position or share the current board string.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Export Current FEN */}
        <div className="mt-4">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Current FEN
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={currentFen}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 rounded-xl border border-white/10 bg-[#0d1217] px-3 py-2 font-mono text-xs text-emerald-200 outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-400/12 px-3 py-2 text-xs font-medium text-emerald-200 transition hover:bg-emerald-400/20"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>

        {/* Import FEN */}
        <form onSubmit={handleSubmit} className="mt-4">
          <label
            htmlFor="fen-import-input"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Load FEN
          </label>
          <div className="flex gap-2">
            <input
              id="fen-import-input"
              type="text"
              value={fenInput}
              onChange={(e) => {
                setFenInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste full FEN or piece placement (e.g. 6k1/5ppp/8/...)"
              className="flex-1 rounded-xl border border-white/10 bg-[#0d1217] px-3 py-2 font-mono text-xs text-[#f2efe9] placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-semibold text-[#0d1217] transition hover:bg-emerald-300"
            >
              Load
            </button>
          </div>
          {error && (
            <p className="mt-1.5 text-xs text-rose-300">{error}</p>
          )}
        </form>

        {/* Quick Starter Teaching Positions */}
        <div className="mt-5 border-t border-white/[0.08] pt-4">
          <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-[#e8cfa0]" />
            <span>Quick Teaching Positions</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TEACHING_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onLoadPreset(preset);
                  onClose();
                }}
                className="group rounded-xl border border-white/[0.08] bg-[#1a222b] px-3 py-2.5 text-left transition hover:border-emerald-400/40 hover:bg-[#1f2a35]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#f2efe9] group-hover:text-emerald-200">
                    {preset.label}
                  </span>
                  {preset.recommendedMode === "play" && (
                    <span className="rounded bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                      play
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {preset.subtitle}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
