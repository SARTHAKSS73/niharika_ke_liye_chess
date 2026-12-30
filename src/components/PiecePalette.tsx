"use client";

import { memo } from "react";
import { Eraser, Lock } from "lucide-react";
import { ChessPiece } from "./ChessPiece";
import { BLACK_PIECES, PIECE_LABELS, WHITE_PIECES } from "@/lib/chess";
import type { BoardMode, InteractionTool, PieceCode } from "@/lib/types";

interface PiecePaletteProps {
  mode: BoardMode;
  activeTool: InteractionTool;
  stampPiece: PieceCode | null;
  onSelectStamp: (piece: PieceCode | null) => void;
  onSelectErase: () => void;
  onSwitchToSetupMode: () => void;
  onStartPaletteDrag: (piece: PieceCode, pointerId: number, clientX: number, clientY: number) => void;
}

export const PiecePalette = memo(function PiecePalette({
  mode,
  activeTool,
  stampPiece,
  onSelectStamp,
  onSelectErase,
  onSwitchToSetupMode,
  onStartPaletteDrag,
}: PiecePaletteProps) {
  const isLocked = mode === "play";

  const renderPieceButton = (piece: PieceCode) => {
    const isSelected = !isLocked && stampPiece === piece;
    return (
      <button
        key={piece}
        type="button"
        disabled={isLocked}
        aria-label={`${PIECE_LABELS[piece]} — drag onto board or click to stamp`}
        title={
          isLocked
            ? "Switch to Setup Mode to add pieces"
            : `${PIECE_LABELS[piece]} (drag to board or tap to stamp)`
        }
        onPointerDown={(e) => {
          if (isLocked || e.button !== 0) return;
          e.preventDefault();
          onStartPaletteDrag(piece, e.pointerId, e.clientX, e.clientY);
        }}
        onClick={(e) => {
          // Handled via pointerup click-vs-drag in RoomWorkspace; keep keyboard support
          if (isLocked || e.detail !== 0) return;
          onSelectStamp(isSelected ? null : piece);
        }}
        style={{ touchAction: "none" }}
        className={`group relative flex aspect-square items-center justify-center rounded-xl border transition select-none ${
          isLocked
            ? "cursor-not-allowed border-white/[0.05] bg-white/[0.02] opacity-40"
            : isSelected
              ? "border-emerald-400/70 bg-emerald-400/15 shadow-[0_0_0_1px_rgba(52,211,153,0.35)]"
              : "cursor-grab border-white/[0.08] bg-[#1a232d] hover:border-emerald-300/40 hover:bg-[#212c38] active:cursor-grabbing active:scale-95"
        }`}
      >
        <div className="h-[80%] w-[80%] transition-transform duration-150 group-hover:scale-105">
          <ChessPiece piece={piece} />
        </div>
      </button>
    );
  };

  return (
    <aside
      aria-label="Spare pieces palette"
      className="rounded-2xl border border-white/[0.09] bg-[#151c24]/95 p-3 shadow-xl shadow-black/25 backdrop-blur-sm"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Spare Pieces
          </h2>
          {isLocked && <Lock className="h-3 w-3 text-amber-300/80" />}
        </div>
        {stampPiece && !isLocked && (
          <button
            type="button"
            onClick={() => onSelectStamp(null)}
            className="text-[11px] font-medium text-emerald-300 hover:text-emerald-200"
          >
            Done
          </button>
        )}
      </div>

      {/* Desktop: 2 side-by-side columns (White | Black). Mobile/Tablet: 2 stacked 6-piece rows */}
      <div className="flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:gap-2">
        <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-1">
          {WHITE_PIECES.map(renderPieceButton)}
        </div>
        <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-1">
          {BLACK_PIECES.map(renderPieceButton)}
        </div>
      </div>

      <div className="mt-2.5 border-t border-white/[0.07] pt-2.5">
        <button
          type="button"
          disabled={isLocked}
          onClick={onSelectErase}
          title={
            isLocked
              ? "Switch to Setup Mode to remove pieces"
              : "Click any piece on the board to delete it"
          }
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
            isLocked
              ? "cursor-not-allowed border-white/[0.05] bg-white/[0.02] text-slate-500"
              : activeTool === "erase"
                ? "border-rose-400/60 bg-rose-400/15 text-rose-200"
                : "border-white/[0.08] bg-[#1a232d] text-slate-300 hover:border-rose-300/40 hover:bg-rose-400/10 hover:text-rose-200"
          }`}
        >
          <Eraser className="h-3.5 w-3.5" />
          <span>{activeTool === "erase" && !isLocked ? "Erasing..." : "Eraser"}</span>
        </button>

        {isLocked ? (
          <button
            type="button"
            onClick={onSwitchToSetupMode}
            className="mt-2 w-full rounded-lg bg-amber-300/10 px-2 py-1.5 text-[11px] font-medium leading-tight text-amber-200 transition hover:bg-amber-300/20"
          >
            Edit in Setup Mode
          </button>
        ) : (
          <p className="mt-2 hidden text-center text-[10px] leading-snug text-slate-500 lg:block">
            Drag to place, tap to stamp, or drag off board to remove.
          </p>
        )}
      </div>
    </aside>
  );
});
