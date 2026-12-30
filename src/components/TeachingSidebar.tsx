"use client";

import { memo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Eraser,
  FlipVertical2,
  Hand,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square as SquareIcon,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { ANNOTATION_COLORS, BOARD_THEMES } from "@/lib/chess";
import type {
  AnnotationColor,
  BoardMode,
  BoardTheme,
  Color,
  InteractionTool,
  RulesStatus,
} from "@/lib/types";

interface TeachingSidebarProps {
  mode: BoardMode;
  turn: Color;
  rulesStatus: RulesStatus | null;
  modeNotice: string | null;
  activeTool: InteractionTool;
  activeColor: AnnotationColor;
  boardTheme: BoardTheme;
  canUndo: boolean;
  canRedo: boolean;
  historyIndex: number;
  historyLength: number;
  hasAnnotations: boolean;
  currentFen: string;
  onChangeMode: (mode: BoardMode) => void;
  onChangeTurn: (turn: Color) => void;
  onChangeTool: (tool: InteractionTool) => void;
  onChangeColor: (color: AnnotationColor) => void;
  onChangeTheme: (theme: BoardTheme) => void;
  onUndo: () => void;
  onRedo: () => void;
  onStartPosition: () => void;
  onClearBoard: () => void;
  onFlipBoard: () => void;
  onClearArrows: () => void;
  onOpenFenModal: () => void;
}

const COLOR_ORDER: AnnotationColor[] = ["emerald", "amber", "rose", "sky"];
const THEME_ORDER: BoardTheme[] = ["emerald", "walnut", "slate"];

export const TeachingSidebar = memo(function TeachingSidebar({
  mode,
  turn,
  rulesStatus,
  modeNotice,
  activeTool,
  activeColor,
  boardTheme,
  canUndo,
  canRedo,
  historyIndex,
  historyLength,
  hasAnnotations,
  currentFen,
  onChangeMode,
  onChangeTurn,
  onChangeTool,
  onChangeColor,
  onChangeTheme,
  onUndo,
  onRedo,
  onStartPosition,
  onClearBoard,
  onFlipBoard,
  onClearArrows,
  onOpenFenModal,
}: TeachingSidebarProps) {
  const [fenCopied, setFenCopied] = useState(false);

  const handleCopyFen = async () => {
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
    setFenCopied(true);
    window.setTimeout(() => setFenCopied(false), 1600);
  };

  return (
    <aside className="flex flex-col gap-3">
      {/* Mode & Status Card */}
      <section className="rounded-2xl border border-white/[0.09] bg-[#151c24]/95 p-4 shadow-xl shadow-black/25">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Board Mode
          </span>
          <span className="font-mono text-[10px] text-slate-500">
            {mode === "play" ? "chess.js enforced" : "Free arrange"}
          </span>
        </div>

        {/* Segmented toggle */}
        <div
          role="group"
          aria-label="Board mode"
          className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#0e141a] p-1"
        >
          <button
            type="button"
            onClick={() => onChangeMode("play")}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
              mode === "play"
                ? "bg-emerald-400/18 text-emerald-200 ring-1 ring-emerald-400/35"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Play Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("setup")}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
              mode === "setup"
                ? "bg-[#e8cfa0]/18 text-[#f5e3be] ring-1 ring-[#e8cfa0]/40"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Setup Mode</span>
          </button>
        </div>

        {/* Side to move */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#10161d] px-3 py-2">
          <span className="text-xs text-slate-400">
            {mode === "setup" ? "Start turn" : "To move"}
          </span>
          <div className="flex items-center gap-1">
            {(["w", "b"] as const).map((side) => (
              <button
                key={side}
                type="button"
                disabled={mode === "play"}
                title={
                  mode === "play"
                    ? "Switch to Setup Mode to change whose turn it is"
                    : `Set ${side === "w" ? "White" : "Black"} to move`
                }
                onClick={() => onChangeTurn(side)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  turn === side
                    ? "bg-white/12 text-[#f2efe9] ring-1 ring-white/20"
                    : mode === "play"
                      ? "cursor-not-allowed text-slate-600"
                      : "text-slate-500 hover:bg-white/5 hover:text-slate-300"
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full border ${
                    side === "w"
                      ? "border-slate-400 bg-[#f7f4ec]"
                      : "border-slate-500 bg-[#1a222a]"
                  }`}
                />
                {side === "w" ? "White" : "Black"}
              </button>
            ))}
          </div>
        </div>

        {/* Inline validation warning when trying to enter Play Mode */}
        {modeNotice && (
          <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] leading-relaxed text-amber-100">
            {modeNotice}
          </div>
        )}

        {/* Live chess.js status in Play Mode */}
        {mode === "play" && rulesStatus && rulesStatus.valid && (
          <div
            className={`mt-3 flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium ${
              rulesStatus.isCheckmate
                ? "border-red-500/50 bg-red-500/15 text-red-100"
                : rulesStatus.isDraw
                  ? "border-sky-400/40 bg-sky-400/12 text-sky-100"
                  : rulesStatus.isCheck
                    ? "border-red-400/45 bg-red-500/15 text-red-100"
                    : "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-100"
            }`}
          >
            <span>
              {rulesStatus.isCheckmate
                ? `Checkmate — ${rulesStatus.winner === "w" ? "White" : "Black"} wins!`
                : rulesStatus.isStalemate
                  ? "Draw — Stalemate"
                  : rulesStatus.isInsufficientMaterial
                    ? "Draw — Insufficient material"
                    : rulesStatus.isThreefoldRepetition
                      ? "Draw — Threefold repetition"
                      : rulesStatus.isDrawByFiftyMoves
                        ? "Draw — Fifty-move rule"
                        : rulesStatus.isCheck
                          ? `Check! ${rulesStatus.turn === "w" ? "White" : "Black"} to move`
                          : `${rulesStatus.turn === "w" ? "White" : "Black"} to move`}
            </span>
          </div>
        )}
      </section>

      {/* Teaching Tools Card */}
      <section className="rounded-2xl border border-white/[0.09] bg-[#151c24]/95 p-4 shadow-xl shadow-black/25">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Teaching Tools
          </span>
          {hasAnnotations && (
            <button
              type="button"
              onClick={onClearArrows}
              className="text-[11px] font-medium text-rose-300 transition hover:text-rose-200"
            >
              Clear Arrows
            </button>
          )}
        </div>

        {/* Tool buttons */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: "move", label: "Move", icon: Hand, disabled: false },
              { id: "arrow", label: "Arrow", icon: ArrowUpRight, disabled: false },
              { id: "highlight", label: "Mark", icon: SquareIcon, disabled: false },
              {
                id: "erase",
                label: "Erase",
                icon: Eraser,
                disabled: mode === "play",
              },
            ] as const
          ).map(({ id, label, icon: Icon, disabled }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                onClick={() => onChangeTool(id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition ${
                  disabled
                    ? "cursor-not-allowed border-white/[0.04] bg-white/[0.02] text-slate-600"
                    : active
                      ? id === "erase"
                        ? "border-rose-400/55 bg-rose-400/15 text-rose-200"
                        : "border-emerald-400/55 bg-emerald-400/15 text-emerald-100"
                      : "border-white/[0.07] bg-[#1a232d] text-slate-300 hover:border-white/20 hover:bg-[#212d39]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Annotation Colors */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#10161d] px-3 py-2">
          <span className="text-xs text-slate-400">Arrow color</span>
          <div className="flex items-center gap-2">
            {COLOR_ORDER.map((color) => {
              const info = ANNOTATION_COLORS[color];
              const isSelected = activeColor === color;
              return (
                <button
                  key={color}
                  type="button"
                  title={info.label}
                  aria-label={`${info.label} annotation color`}
                  onClick={() => onChangeColor(color)}
                  className={`h-5 w-5 rounded-full transition ${
                    isSelected
                      ? "scale-110 ring-2 ring-offset-2 ring-offset-[#10161d]"
                      : "opacity-75 hover:opacity-100 hover:scale-105"
                  } ${isSelected ? info.ring : ""}`}
                  style={{ backgroundColor: info.hex }}
                />
              );
            })}
          </div>
        </div>

        <p className="mt-2.5 text-[10px] leading-relaxed text-slate-500">
          Tip: Right-drag to draw an arrow, right-click to highlight a square.
          Hold <kbd className="rounded bg-white/10 px-1 font-mono text-slate-300">Shift</kbd>{" "}
          Rose · <kbd className="rounded bg-white/10 px-1 font-mono text-slate-300">Alt</kbd>{" "}
          Sky · <kbd className="rounded bg-white/10 px-1 font-mono text-slate-300">Ctrl</kbd>{" "}
          Amber.
        </p>
      </section>

      {/* Board Controls & History Card */}
      <section className="rounded-2xl border border-white/[0.09] bg-[#151c24]/95 p-4 shadow-xl shadow-black/25">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Board Controls
          </span>
          <span className="font-mono text-[10px] text-slate-500">
            Step {historyIndex + 1}/{historyLength}
          </span>
        </div>

        {/* Undo / Redo */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl/Cmd + Z)"
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              canUndo
                ? "border-white/[0.09] bg-[#1a232d] text-slate-200 hover:border-white/25 hover:bg-[#222e3b]"
                : "cursor-not-allowed border-white/[0.05] bg-white/[0.02] text-slate-600"
            }`}
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl/Cmd + Shift + Z)"
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              canRedo
                ? "border-white/[0.09] bg-[#1a232d] text-slate-200 hover:border-white/25 hover:bg-[#222e3b]"
                : "cursor-not-allowed border-white/[0.05] bg-white/[0.02] text-slate-600"
            }`}
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span>Redo</span>
          </button>
        </div>

        {/* Actions */}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onStartPosition}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#1a232d] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-300/35 hover:bg-[#222e3b]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-emerald-300" />
            <span>Start Pos</span>
          </button>
          <button
            type="button"
            onClick={onClearBoard}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#1a232d] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-rose-300/35 hover:bg-rose-400/10 hover:text-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-300" />
            <span>Clear Board</span>
          </button>
          <button
            type="button"
            onClick={onFlipBoard}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#1a232d] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-[#222e3b]"
          >
            <FlipVertical2 className="h-3.5 w-3.5 text-[#e8cfa0]" />
            <span>Flip Board</span>
          </button>
          <button
            type="button"
            disabled={!hasAnnotations}
            onClick={onClearArrows}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              hasAnnotations
                ? "border-white/[0.08] bg-[#1a232d] text-slate-200 hover:border-amber-300/35 hover:bg-[#222e3b]"
                : "cursor-not-allowed border-white/[0.04] bg-white/[0.02] text-slate-600"
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Clear Marks</span>
          </button>
        </div>

        {/* FEN Import / Export */}
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={onOpenFenModal}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#111820] px-3 py-2 text-xs font-medium text-[#e8cfa0] transition hover:border-[#e8cfa0]/40 hover:bg-[#1a232e]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>FEN &amp; Puzzles</span>
          </button>
          <button
            type="button"
            onClick={handleCopyFen}
            title="Copy current FEN"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#111820] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-emerald-400/40 hover:text-emerald-200"
          >
            {fenCopied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{fenCopied ? "Copied" : "FEN"}</span>
          </button>
        </div>

        {/* Subtle Board Theme Selector */}
        <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-3">
          <span className="text-[11px] text-slate-400">Board theme</span>
          <div className="flex items-center gap-1.5">
            {THEME_ORDER.map((id) => {
              const t = BOARD_THEMES[id];
              const selected = boardTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  title={`${t.label} board theme`}
                  className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${
                    selected
                      ? "border-emerald-400/45 bg-emerald-400/12 text-emerald-100"
                      : "border-white/10 bg-[#10161d] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/25"
                    style={{
                      background: `linear-gradient(135deg, ${t.light} 50%, ${t.dark} 50%)`,
                    }}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </aside>
  );
});
