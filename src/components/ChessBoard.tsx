"use client";

import React, { useMemo } from "react";
import { Trash2, X } from "lucide-react";
import { ChessPiece } from "./ChessPiece";
import {
  ANNOTATION_COLORS,
  BOARD_THEMES,
  FILES,
  RANKS,
  coordsToSquare,
  isLightSquare,
  squareToDisplayIndices,
} from "@/lib/chess";
import type {
  AnnotationColor,
  BoardArrow,
  BoardHighlight,
  BoardMap,
  BoardTheme,
  Color,
  MoveSquares,
  PieceCode,
  PieceType,
  RemoteCursor,
  Square,
} from "@/lib/types";
import type { LegalTarget } from "@/lib/chess";

export interface PreviewArrow {
  from: Square;
  to: Square;
  color: AnnotationColor;
}

export interface PendingPromotion {
  from: Square;
  to: Square;
  color: Color;
}

interface ChessBoardProps {
  boardRef: React.RefObject<HTMLDivElement | null>;
  position: BoardMap;
  flipped: boolean;
  theme: BoardTheme;
  lastMove: MoveSquares | null;
  selectedSquare: Square | null;
  hoverSquare: Square | null;
  draggingFromSquare: Square | null;
  isDeletingOutside: boolean;
  isShaking?: boolean;
  checkSquare: Square | null;
  legalTargets: LegalTarget[];
  arrows: BoardArrow[];
  previewArrow: PreviewArrow | null;
  highlights: BoardHighlight[];
  remoteCursors: RemoteCursor[];
  cursorClass: string;
  pendingPromotion: PendingPromotion | null;
  onSelectPromotion: (piece: Exclude<PieceType, "p" | "k">) => void;
  onCancelPromotion: () => void;
  onBoardPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onBoardPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onBoardPointerLeave: () => void;
}

function getArrowCenter(square: Square, flipped: boolean): { cx: number; cy: number } {
  const { col, row } = squareToDisplayIndices(square, flipped);
  return { cx: col * 100 + 50, cy: row * 100 + 50 };
}

function renderArrowShape(
  key: string,
  from: Square,
  to: Square,
  color: AnnotationColor,
  flipped: boolean,
  isPreview: boolean
) {
  if (from === to) return null;
  const start = getArrowCenter(from, flipped);
  const end = getArrowCenter(to, flipped);
  const dx = end.cx - start.cx;
  const dy = end.cy - start.cy;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return null;

  const style = ANNOTATION_COLORS[color];
  const opacity = isPreview ? 0.62 : 0.88;

  const absCol = Math.abs(dx / 100);
  const absRow = Math.abs(dy / 100);
  const isKnightMove =
    (Math.round(absCol) === 2 && Math.round(absRow) === 1) ||
    (Math.round(absCol) === 1 && Math.round(absRow) === 2);

  const headLength = 34;
  const headWidth = 30;
  const shaftWidth = 13.5;

  if (isKnightMove) {
    // Smooth bent L-shaped arrow (long leg first, then short turn into target)
    const elbow =
      Math.abs(dx) > Math.abs(dy)
        ? { x: end.cx, y: start.cy }
        : { x: start.cx, y: end.cy };

    const sx = Math.sign(elbow.x - start.cx);
    const sy = Math.sign(elbow.y - start.cy);
    const startOffset = 22;
    const p0 = { x: start.cx + sx * startOffset, y: start.cy + sy * startOffset };

    const ex = end.cx - elbow.x;
    const ey = end.cy - elbow.y;
    const edist = Math.hypot(ex, ey);
    const ux = ex / edist;
    const uy = ey / edist;

    const tipX = end.cx - ux * 10;
    const tipY = end.cy - uy * 10;
    const baseX = tipX - ux * headLength;
    const baseY = tipY - uy * headLength;

    const perpX = -uy;
    const perpY = ux;
    const headPoints = [
      `${tipX},${tipY}`,
      `${baseX + perpX * (headWidth / 2)},${baseY + perpY * (headWidth / 2)}`,
      `${baseX - perpX * (headWidth / 2)},${baseY - perpY * (headWidth / 2)}`,
    ].join(" ");

    return (
      <g key={key} opacity={opacity}>
        <path
          d={`M ${p0.x} ${p0.y} L ${elbow.x} ${elbow.y} L ${baseX + ux * 2} ${baseY + uy * 2}`}
          fill="none"
          stroke={style.hex}
          strokeWidth={shaftWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon points={headPoints} fill={style.hex} />
      </g>
    );
  }

  const ux = dx / dist;
  const uy = dy / dist;
  const startOffset = 22;
  const tipOffset = 10;

  const p0x = start.cx + ux * startOffset;
  const p0y = start.cy + uy * startOffset;
  const tipX = end.cx - ux * tipOffset;
  const tipY = end.cy - uy * tipOffset;
  const baseX = tipX - ux * headLength;
  const baseY = tipY - uy * headLength;

  const perpX = -uy;
  const perpY = ux;
  const headPoints = [
    `${tipX},${tipY}`,
    `${baseX + perpX * (headWidth / 2)},${baseY + perpY * (headWidth / 2)}`,
    `${baseX - perpX * (headWidth / 2)},${baseY - perpY * (headWidth / 2)}`,
  ].join(" ");

  return (
    <g key={key} opacity={opacity}>
      <line
        x1={p0x}
        y1={p0y}
        x2={baseX + ux * 2}
        y2={baseY + uy * 2}
        stroke={style.hex}
        strokeWidth={shaftWidth}
        strokeLinecap="round"
      />
      <polygon points={headPoints} fill={style.hex} />
    </g>
  );
}

const PROMOTION_TYPES: Exclude<PieceType, "p" | "k">[] = ["q", "r", "b", "n"];

export function ChessBoard({
  boardRef,
  position,
  flipped,
  theme,
  lastMove,
  selectedSquare,
  hoverSquare,
  draggingFromSquare,
  isDeletingOutside,
  isShaking = false,
  checkSquare,
  legalTargets,
  arrows,
  previewArrow,
  highlights,
  remoteCursors,
  cursorClass,
  pendingPromotion,
  onSelectPromotion,
  onCancelPromotion,
  onBoardPointerDown,
  onBoardPointerMove,
  onBoardPointerLeave,
}: ChessBoardProps) {
  const palette = BOARD_THEMES[theme];

  const highlightMap = useMemo(() => {
    const map = new Map<Square, AnnotationColor>();
    for (const h of highlights) map.set(h.square, h.color);
    return map;
  }, [highlights]);

  const legalMap = useMemo(() => {
    const map = new Map<Square, LegalTarget>();
    for (const t of legalTargets) map.set(t.to, t);
    return map;
  }, [legalTargets]);

  const squares = useMemo(() => {
    const list: { square: Square; row: number; col: number }[] = [];
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const sq = coordsToSquare(col, row, flipped);
        if (sq) list.push({ square: sq, row, col });
      }
    }
    return list;
  }, [flipped]);

  return (
    <div className="relative w-full select-none">
      {/* Soft floating banner when dragging a piece outside the board to remove */}
      {isDeletingOutside && (
        <div className="pointer-events-none absolute -top-9 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-950/90 px-3 py-1 text-xs font-medium text-rose-100 shadow-lg backdrop-blur">
          <Trash2 className="h-3.5 w-3.5 text-rose-300" />
          <span>Release to remove piece</span>
        </div>
      )}

      {/* Board frame */}
      <div
        className={`relative rounded-2xl p-2 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.68)] transition-all duration-150 sm:p-2.5 ${
          isDeletingOutside
            ? "ring-2 ring-rose-400/70 bg-rose-950/25"
            : isShaking
              ? "animate-illegal-shake ring-2 ring-red-500/80 bg-red-950/20"
              : "bg-[#171f27]"
        }`}
        style={{
          border: `1px solid ${
            isDeletingOutside
              ? "rgba(251, 113, 133, 0.55)"
              : isShaking
                ? "rgba(239, 68, 68, 0.65)"
                : palette.frameBorder
          }`,
        }}
      >
        <div
          ref={boardRef}
          onPointerDown={onBoardPointerDown}
          onPointerMove={onBoardPointerMove}
          onPointerLeave={onBoardPointerLeave}
          onContextMenu={(e) => e.preventDefault()}
          role="application"
          aria-label="Interactive chessboard"
          style={{ touchAction: "none" }}
          className={`relative grid aspect-square w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-lg ${cursorClass}`}
        >
          {squares.map(({ square, row, col }) => {
            const light = isLightSquare(square);
            const piece = position[square];
            const isSelected = selectedSquare === square;
            const isHovered = hoverSquare === square;
            const isLastMove =
              lastMove?.from === square || lastMove?.to === square;
            const isCheck = checkSquare === square;
            const highlightColor = highlightMap.get(square);
            const legal = legalMap.get(square);
            const isDragOrigin = draggingFromSquare === square;

            const bg = light ? palette.light : palette.dark;
            const coordColor = light ? palette.lightCoord : palette.darkCoord;
            const showRank = col === 0;
            const showFile = row === 7;
            const displayRank = flipped ? RANKS[7 - row] : RANKS[row];
            const displayFile = flipped ? FILES[7 - col] : FILES[col];

            return (
              <div
                key={square}
                data-square={square}
                className="relative flex items-center justify-center overflow-hidden"
                style={{ backgroundColor: bg }}
              >
                {/* Last move subtle warm tint */}
                {isLastMove && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: light
                        ? "rgba(234, 198, 92, 0.36)"
                        : "rgba(234, 198, 92, 0.28)",
                    }}
                  />
                )}

                {/* User highlight overlay */}
                {highlightColor && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: ANNOTATION_COLORS[highlightColor].highlight,
                      boxShadow: `inset 0 0 0 2px ${ANNOTATION_COLORS[highlightColor].hex}`,
                    }}
                  />
                )}

                {/* Selected square */}
                {isSelected && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: "rgba(52, 211, 153, 0.30)",
                      boxShadow: "inset 0 0 0 2.5px rgba(16, 185, 129, 0.72)",
                    }}
                  />
                )}

                {/* Bright red check highlight */}
                {isCheck && (
                  <div
                    className="animate-check-pulse pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "radial-gradient(circle, rgba(239,68,68,0.96) 0%, rgba(220,38,38,0.82) 52%, rgba(185,28,28,0.52) 100%)",
                      boxShadow: "inset 0 0 0 2.5px rgba(254, 202, 202, 0.72)",
                    }}
                  />
                )}

                {/* Drag target hover ring */}
                {isHovered && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      boxShadow: "inset 0 0 0 3px rgba(255, 255, 255, 0.72)",
                    }}
                  />
                )}

                {/* Coordinate labels */}
                {showRank && (
                  <span
                    className="pointer-events-none absolute left-[4px] top-[2px] z-10 font-mono text-[9px] font-bold leading-none sm:text-[10px]"
                    style={{ color: coordColor, opacity: 0.85 }}
                  >
                    {displayRank}
                  </span>
                )}
                {showFile && (
                  <span
                    className="pointer-events-none absolute bottom-[2px] right-[4px] z-10 font-mono text-[9px] font-bold leading-none sm:text-[10px]"
                    style={{ color: coordColor, opacity: 0.85 }}
                  >
                    {displayFile}
                  </span>
                )}

                {/* Piece */}
                {piece && (
                  <div
                    className={`pointer-events-none relative z-10 h-[84%] w-[84%] transition-opacity duration-100 ${
                      isDragOrigin ? "opacity-25 scale-95" : "opacity-100"
                    }`}
                  >
                    <ChessPiece piece={piece} />
                  </div>
                )}

                {/* Legal move indicator (Play Mode) */}
                {legal && !legal.isCapture && (
                  <div className="pointer-events-none absolute z-20 h-[28%] w-[28%] rounded-full bg-slate-950/32 ring-1 ring-white/25" />
                )}
                {legal && legal.isCapture && (
                  <div className="pointer-events-none absolute inset-[5%] z-20 rounded-full border-[4.5px] border-slate-950/38 ring-1 ring-white/20 sm:border-[5px]" />
                )}
              </div>
            );
          })}

          {/* Arrows SVG Layer */}
          <svg
            viewBox="0 0 800 800"
            className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            aria-hidden="true"
          >
            {arrows.map((arrow) =>
              renderArrowShape(arrow.id, arrow.from, arrow.to, arrow.color, flipped, false)
            )}
            {previewArrow &&
              previewArrow.from !== previewArrow.to &&
              renderArrowShape(
                "__preview__",
                previewArrow.from,
                previewArrow.to,
                previewArrow.color,
                flipped,
                true
              )}
          </svg>

          {/* Remote live pointers */}
          {remoteCursors.map((cursor) => {
            const displayX = flipped ? 1 - cursor.x : cursor.x;
            const displayY = flipped ? 1 - cursor.y : cursor.y;
            return (
              <div
                key={cursor.clientId}
                className="pointer-events-none absolute z-30 transition-[left,top] duration-75 ease-out"
                style={{
                  left: `${Math.max(0, Math.min(1, displayX)) * 100}%`,
                  top: `${Math.max(0, Math.min(1, displayY)) * 100}%`,
                  transform: "translate(-50%, -50%)",
                }}
              >
                <span
                  className="block h-3 w-3 rounded-full border-2 border-[#0e1318] shadow-md"
                  style={{ backgroundColor: cursor.accent }}
                />
                <span
                  className="ml-2 mt-0.5 inline-block whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-[#0d1217] shadow"
                  style={{ backgroundColor: cursor.accent }}
                >
                  {cursor.name}
                </span>
              </div>
            );
          })}

          {/* Promotion picker overlay (Normal Rules Mode) */}
          {pendingPromotion && (
            <div
              className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px]"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="animate-subtle-pop rounded-2xl border border-white/15 bg-[#151d26] p-3.5 shadow-2xl">
                <div className="mb-2.5 flex items-center justify-between gap-4">
                  <span className="text-xs font-semibold text-[#f2efe9]">
                    Promote pawn
                  </span>
                  <button
                    type="button"
                    onClick={onCancelPromotion}
                    className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    aria-label="Cancel promotion"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {PROMOTION_TYPES.map((type) => {
                    const code = `${pendingPromotion.color}${type.toUpperCase()}` as PieceCode;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => onSelectPromotion(type)}
                        className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-[#1c2632] p-1.5 transition hover:border-emerald-400/60 hover:bg-emerald-400/15"
                      >
                        <ChessPiece piece={code} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
