"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Crown, Handshake, RotateCcw } from "lucide-react";
import { ChessBoard, type PendingPromotion, type PreviewArrow } from "./ChessBoard";
import { ChessPiece } from "./ChessPiece";
import { FenModal } from "./FenModal";
import { PiecePalette } from "./PiecePalette";
import { RoomHeader } from "./RoomHeader";
import { TeachingSidebar } from "./TeachingSidebar";
import {
  boardStateToFen,
  createEmptyPositionState,
  createInitialSnapshot,
  createStartPositionState,
  coordsToSquare,
  fenToPositionState,
  getCurrentPosition,
  getLegalTargetsFromSquare,
  getPieceColor,
  getRulesStatus,
  normalizeCastling,
  normalizeRoomSnapshot,
  pushHistoryPosition,
  syncStateForPlayMode,
  toggleArrow,
  tryLegalMove,
  validateForPlayMode,
} from "@/lib/chess";
import {
  loadStoredDisplayName,
  sanitizeDisplayName,
  saveStoredDisplayName,
} from "@/lib/room";
import {
  loadLocalRoomSnapshot,
  useRoomSync,
  type DeltaBroadcast,
} from "@/hooks/useRoomSync";
import type { SupabasePublicConfig } from "@/lib/supabase";
import type {
  AnnotationColor,
  BoardMap,
  BoardMode,
  BoardPositionState,
  BoardTheme,
  Color,
  InteractionTool,
  PieceCode,
  PieceType,
  RoomSnapshot,
  Square,
  TeachingPreset,
} from "@/lib/types";

interface RoomWorkspaceProps {
  roomId: string;
  supabaseConfig?: SupabasePublicConfig | null;
}

type ActiveDrag =
  | {
      kind: "board";
      from: Square;
      piece: PieceCode;
      pointerId: number;
      startX: number;
      startY: number;
      clientX: number;
      clientY: number;
      moved: boolean;
    }
  | {
      kind: "palette";
      piece: PieceCode;
      pointerId: number;
      startX: number;
      startY: number;
      clientX: number;
      clientY: number;
      moved: boolean;
    }
  | {
      kind: "arrow";
      from: Square;
      current: Square;
      color: AnnotationColor;
      pointerId: number;
    };

const DRAG_THRESHOLD_PX = 6;
const THEME_STORAGE_KEY = "nklc:boardTheme";

function resolveRightClickColor(
  e: { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean },
  fallback: AnnotationColor
): AnnotationColor {
  if (e.shiftKey) return "rose";
  if (e.altKey) return "sky";
  if (e.ctrlKey || e.metaKey) return "amber";
  return fallback;
}

function isValidTheme(val: string | null): val is BoardTheme {
  return val === "emerald" || val === "walnut" || val === "slate";
}

export function RoomWorkspace({ roomId, supabaseConfig }: RoomWorkspaceProps) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot>(() => createInitialSnapshot());
  const snapshotRef = useRef<RoomSnapshot>(snapshot);

  const [displayName, setDisplayName] = useState("Player");
  const [flipped, setFlipped] = useState(false);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>("emerald");
  const [activeTool, setActiveTool] = useState<InteractionTool>("move");
  const [activeColor, setActiveColor] = useState<AnnotationColor>("emerald");
  const [stampPiece, setStampPiece] = useState<PieceCode | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [hoverSquare, setHoverSquare] = useState<Square | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [isDeletingOutside, setIsDeletingOutside] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [illegalToast, setIllegalToast] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [modeNotice, setModeNotice] = useState<string | null>(null);
  const [fenModalOpen, setFenModalOpen] = useState(false);
  const [floatingPieceSize, setFloatingPieceSize] = useState(64);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const activeDragRef = useRef<ActiveDrag | null>(null);
  const activeToolRef = useRef<InteractionTool>(activeTool);
  const activeColorRef = useRef<AnnotationColor>(activeColor);
  const flippedRef = useRef<boolean>(flipped);
  const selectedSquareRef = useRef<Square | null>(selectedSquare);
  const stampPieceRef = useRef<PieceCode | null>(stampPiece);
  const toastTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    activeDragRef.current = activeDrag;
  }, [activeDrag]);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  useEffect(() => {
    activeColorRef.current = activeColor;
  }, [activeColor]);

  useEffect(() => {
    flippedRef.current = flipped;
  }, [flipped]);

  useEffect(() => {
    selectedSquareRef.current = selectedSquare;
  }, [selectedSquare]);

  useEffect(() => {
    stampPieceRef.current = stampPiece;
  }, [stampPiece]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  // Hydrate client-only preferences & cached room state after mount
  useEffect(() => {
    queueMicrotask(() => {
      const savedName = loadStoredDisplayName();
      if (savedName) setDisplayName(savedName);

      try {
        const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (isValidTheme(savedTheme)) setBoardTheme(savedTheme);
      } catch {
        // ignore storage errors
      }

      const cached = loadLocalRoomSnapshot(roomId);
      if (cached && cached.version > snapshotRef.current.version) {
        const normalized = normalizeRoomSnapshot(cached);
        snapshotRef.current = normalized;
        setSnapshot(normalized);
      }
    });
  }, [roomId]);

  const triggerIllegalFeedback = useCallback((message: string) => {
    setIllegalToast(message);
    setIsShaking(false);
    // Restart CSS shake animation cleanly on repeated illegal attempts
    requestAnimationFrame(() => setIsShaking(true));

    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);

    toastTimerRef.current = window.setTimeout(() => {
      setIllegalToast(null);
      toastTimerRef.current = null;
    }, 2800);
    shakeTimerRef.current = window.setTimeout(() => {
      setIsShaking(false);
      shakeTimerRef.current = null;
    }, 320);
  }, []);

  const handleRemoteSnapshot = useCallback(
    (incomingRaw: RoomSnapshot) => {
      const incoming = normalizeRoomSnapshot(incomingRaw);
      const current = snapshotRef.current;
      const isNewer =
        incoming.version > current.version ||
        (incoming.version === current.version &&
          incoming.updatedAt > current.updatedAt);

      if (!isNewer) return;

      snapshotRef.current = incoming;
      setSnapshot(incoming);
      setPendingPromotion(null);
      setModeNotice(null);
      setSelectedSquare(null);
    },
    []
  );

  const handleRemoteDelta = useCallback(
    (delta: DeltaBroadcast, senderId: string): boolean => {
      const current = snapshotRef.current;

      // Ignore duplicate/stale packets
      if (delta.version <= current.version) return true;
      // If we missed an intermediate version, ask caller to trigger auto-resync!
      if (delta.baseVersion !== current.version) return false;

      let next: RoomSnapshot | null = null;

      if (delta.type === "play_move") {
        const pos = getCurrentPosition(current);
        const result = tryLegalMove(pos, delta.from, delta.to, delta.promotion);
        if (!result.ok) return false;
        const pushed = pushHistoryPosition(current, result.nextState, senderId);
        next = {
          ...pushed,
          version: delta.version,
          updatedAt: delta.updatedAt,
          updatedBy: senderId,
        };
      } else if (delta.type === "position_fen") {
        const parsed = fenToPositionState(delta.fen);
        if (!parsed.ok) return false;
        const nextPos: BoardPositionState = {
          ...parsed.state,
          lastMove: delta.lastMove,
        };
        const pushed = pushHistoryPosition(current, nextPos, senderId);
        next = {
          ...pushed,
          version: delta.version,
          updatedAt: delta.updatedAt,
          updatedBy: senderId,
          mode: delta.mode,
          arrows: delta.arrows ?? current.arrows,
          highlights: delta.highlights ?? current.highlights,
        };
      } else if (delta.type === "annotations_update") {
        next = {
          ...current,
          version: delta.version,
          updatedAt: delta.updatedAt,
          updatedBy: senderId,
          arrows: delta.arrows,
          highlights: delta.highlights,
        };
      } else if (delta.type === "history_step") {
        if (delta.historyIndex < 0 || delta.historyIndex >= current.history.length) {
          return false;
        }
        next = {
          ...current,
          version: delta.version,
          updatedAt: delta.updatedAt,
          updatedBy: senderId,
          historyIndex: delta.historyIndex,
        };
      } else if (delta.type === "mode_change") {
        next = {
          ...current,
          version: delta.version,
          updatedAt: delta.updatedAt,
          updatedBy: senderId,
          mode: delta.mode,
        };
      }

      if (!next) return false;

      snapshotRef.current = next;
      setSnapshot(next);
      if (delta.type !== "annotations_update") {
        setPendingPromotion(null);
        setModeNotice(null);
        setSelectedSquare(null);
      }
      return true;
    },
    []
  );

  const {
    clientId,
    accent,
    transport,
    status,
    errorDetail,
    peers,
    remoteCursors,
    publishDelta,
    publishCursor,
  } = useRoomSync({
    roomId,
    displayName,
    supabaseConfig,
    snapshotRef,
    onRemoteSnapshot: handleRemoteSnapshot,
    onRemoteDelta: handleRemoteDelta,
  });

  const commitWithDelta = useCallback(
    (
      updater: (prev: RoomSnapshot) => RoomSnapshot,
      buildDelta: (prev: RoomSnapshot, next: RoomSnapshot) => DeltaBroadcast
    ) => {
      const prev = snapshotRef.current;
      const next = updater(prev);
      if (next === prev) return;
      snapshotRef.current = next;
      // Broadcast tiny ~120B delta over WebSocket FIRST, then update React state!
      publishDelta(buildDelta(prev, next), next);
      setSnapshot(next);
    },
    [publishDelta]
  );

  const handleChangeName = useCallback((name: string) => {
    const cleaned = sanitizeDisplayName(name);
    setDisplayName(cleaned);
    saveStoredDisplayName(cleaned);
  }, []);

  const handleChangeTheme = useCallback((theme: BoardTheme) => {
    setBoardTheme(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, []);

  const currentPos = useMemo(() => getCurrentPosition(snapshot), [snapshot]);
  const currentFen = useMemo(() => boardStateToFen(currentPos), [currentPos]);

  const rulesStatus = useMemo(
    () => (snapshot.mode === "play" ? getRulesStatus(currentPos) : null),
    [snapshot.mode, currentPos]
  );

  // Show legal move dots both when clicking/selecting AND while actively dragging a piece in Play Mode!
  const legalSourceSquare =
    activeDrag?.kind === "board" ? activeDrag.from : selectedSquare;

  const legalTargets = useMemo(() => {
    if (snapshot.mode !== "play" || !legalSourceSquare) return [];
    const piece = currentPos.position[legalSourceSquare];
    if (!piece || getPieceColor(piece) !== currentPos.turn) return [];
    return getLegalTargetsFromSquare(currentPos, legalSourceSquare);
  }, [snapshot.mode, legalSourceSquare, currentPos]);

  const getSquareAtPoint = useCallback(
    (
      clientX: number,
      clientY: number
    ): { square: Square | null; inside: boolean; x: number; y: number } => {
      const el = boardRef.current;
      if (!el) return { square: null, inside: false, x: 0.5, y: 0.5 };
      const rect = el.getBoundingClientRect();
      const inside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;

      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;
      const canonicalX = flippedRef.current ? 1 - relX : relX;
      const canonicalY = flippedRef.current ? 1 - relY : relY;

      if (!inside) {
        return { square: null, inside: false, x: canonicalX, y: canonicalY };
      }

      const col = Math.min(7, Math.max(0, Math.floor(relX * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(relY * 8)));
      return {
        square: coordsToSquare(col, row, flippedRef.current),
        inside: true,
        x: canonicalX,
        y: canonicalY,
      };
    },
    []
  );

  const pushPositionFen = useCallback(
    (
      nextPos: BoardPositionState,
      options?: {
        mode?: BoardMode;
        arrows?: RoomSnapshot["arrows"];
        highlights?: RoomSnapshot["highlights"];
      }
    ) => {
      setModeNotice(null);
      commitWithDelta(
        (prev) => {
          const pushed = pushHistoryPosition(prev, nextPos, clientId);
          return {
            ...pushed,
            mode: options?.mode ?? pushed.mode,
            arrows: options?.arrows ?? pushed.arrows,
            highlights: options?.highlights ?? pushed.highlights,
          };
        },
        (prev, next) => ({
          type: "position_fen",
          baseVersion: prev.version,
          version: next.version,
          updatedAt: next.updatedAt,
          fen: boardStateToFen(nextPos),
          mode: next.mode,
          lastMove: nextPos.lastMove,
          ...(options?.arrows !== undefined ? { arrows: next.arrows } : {}),
          ...(options?.highlights !== undefined ? { highlights: next.highlights } : {}),
        })
      );
    },
    [clientId, commitWithDelta]
  );

  const applyMove = useCallback(
    (
      from: Square,
      to: Square,
      promotion?: Exclude<PieceType, "p" | "k">,
      options?: { silent?: boolean }
    ) => {
      if (from === to) return false;
      const current = snapshotRef.current;
      const pos = getCurrentPosition(current);
      const movingPiece = pos.position[from];
      if (!movingPiece) return false;

      if (current.mode === "play") {
        const result = tryLegalMove(pos, from, to, promotion);
        if (result.ok) {
          setPendingPromotion(null);
          setSelectedSquare(null);
          setIllegalToast(null);
          setModeNotice(null);
          commitWithDelta(
            (prev) => pushHistoryPosition(prev, result.nextState, clientId),
            (prev, next) => ({
              type: "play_move",
              baseVersion: prev.version,
              version: next.version,
              updatedAt: next.updatedAt,
              from,
              to,
              ...(promotion ? { promotion } : {}),
            })
          );
          return true;
        }
        if (result.needsPromotion) {
          setPendingPromotion({
            from,
            to,
            color: getPieceColor(movingPiece),
          });
          setSelectedSquare(null);
          return false;
        }
        if (!options?.silent && result.reason) {
          triggerIllegalFeedback(result.reason);
        }
        return false;
      }

      // Setup Mode: free drag-and-drop with zero restrictions
      const nextMap: BoardMap = { ...pos.position };
      delete nextMap[from];
      nextMap[to] = movingPiece;

      const nextPos: BoardPositionState = {
        position: nextMap,
        turn: pos.turn,
        castling: normalizeCastling(pos.castling, nextMap),
        enPassant: "-",
        halfMove: pos.halfMove,
        fullMove: pos.fullMove,
        lastMove: { from, to },
        lastSan: null,
      };

      setSelectedSquare(null);
      pushPositionFen(nextPos);
      return true;
    },
    [clientId, commitWithDelta, pushPositionFen, triggerIllegalFeedback]
  );

  const placePieceOnSquare = useCallback(
    (piece: PieceCode, target: Square, toggleIfIdentical = false) => {
      const current = snapshotRef.current;
      if (current.mode !== "setup") return;
      const pos = getCurrentPosition(current);
      const nextMap: BoardMap = { ...pos.position };

      if (toggleIfIdentical && nextMap[target] === piece) {
        delete nextMap[target];
      } else {
        nextMap[target] = piece;
      }

      pushPositionFen({
        position: nextMap,
        turn: pos.turn,
        castling: normalizeCastling(pos.castling, nextMap),
        enPassant: "-",
        halfMove: pos.halfMove,
        fullMove: pos.fullMove,
        lastMove: null,
        lastSan: null,
      });
    },
    [pushPositionFen]
  );

  const deletePieceOnSquare = useCallback(
    (target: Square) => {
      const current = snapshotRef.current;
      if (current.mode !== "setup") return;
      const pos = getCurrentPosition(current);
      if (!pos.position[target]) return;

      const nextMap: BoardMap = { ...pos.position };
      delete nextMap[target];

      setSelectedSquare((prev) => (prev === target ? null : prev));
      pushPositionFen({
        position: nextMap,
        turn: pos.turn,
        castling: normalizeCastling(pos.castling, nextMap),
        enPassant: "-",
        halfMove: pos.halfMove,
        fullMove: pos.fullMove,
        lastMove: null,
        lastSan: null,
      });
    },
    [pushPositionFen]
  );

  const toggleHighlightSquare = useCallback(
    (square: Square, color: AnnotationColor) => {
      commitWithDelta(
        (prev) => {
          const existing = prev.highlights.find((h) => h.square === square);
          const nextHighlights = !existing
            ? [...prev.highlights, { square, color }]
            : existing.color === color
              ? prev.highlights.filter((h) => h.square !== square)
              : prev.highlights.map((h) =>
                  h.square === square ? { ...h, color } : h
                );

          return {
            ...prev,
            version: prev.version + 1,
            updatedAt: Date.now(),
            updatedBy: clientId,
            highlights: nextHighlights,
          };
        },
        (prev, next) => ({
          type: "annotations_update",
          baseVersion: prev.version,
          version: next.version,
          updatedAt: next.updatedAt,
          arrows: next.arrows,
          highlights: next.highlights,
        })
      );
    },
    [clientId, commitWithDelta]
  );

  const toggleBoardArrow = useCallback(
    (from: Square, to: Square, color: AnnotationColor) => {
      commitWithDelta(
        (prev) => ({
          ...prev,
          version: prev.version + 1,
          updatedAt: Date.now(),
          updatedBy: clientId,
          arrows: toggleArrow(prev.arrows, from, to, color),
        }),
        (prev, next) => ({
          type: "annotations_update",
          baseVersion: prev.version,
          version: next.version,
          updatedAt: next.updatedAt,
          arrows: next.arrows,
          highlights: next.highlights,
        })
      );
    },
    [clientId, commitWithDelta]
  );

  // Global pointer tracking for smooth drag-and-drop & live arrows across mouse + touch
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const hit = getSquareAtPoint(e.clientX, e.clientY);
      publishCursor({
        square: hit.square,
        x: hit.x,
        y: hit.y,
        active: hit.inside,
      });

      if (drag.kind === "arrow") {
        if (hit.square && hit.square !== drag.current) {
          setActiveDrag({ ...drag, current: hit.square });
        }
        return;
      }

      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      const moved = drag.moved || dist >= DRAG_THRESHOLD_PX;

      setActiveDrag({
        ...drag,
        clientX: e.clientX,
        clientY: e.clientY,
        moved,
      });
      setHoverSquare(moved ? hit.square : null);

      const deleting =
        drag.kind === "board" &&
        moved &&
        !hit.inside &&
        snapshotRef.current.mode === "setup";
      setIsDeletingOutside(deleting);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const hit = getSquareAtPoint(e.clientX, e.clientY);
      setActiveDrag(null);
      setHoverSquare(null);
      setIsDeletingOutside(false);

      if (drag.kind === "arrow") {
        const endSq = hit.square ?? drag.current;
        if (endSq === drag.from) {
          toggleHighlightSquare(drag.from, drag.color);
        } else {
          toggleBoardArrow(drag.from, endSq, drag.color);
        }
        return;
      }

      if (drag.kind === "palette") {
        if (!drag.moved) {
          setStampPiece((prev) => (prev === drag.piece ? null : drag.piece));
          setActiveTool("move");
          setSelectedSquare(null);
          return;
        }
        if (hit.square) {
          placePieceOnSquare(drag.piece, hit.square, false);
        }
        return;
      }

      // drag.kind === "board"
      if (!drag.moved) {
        const currentSelected = selectedSquareRef.current;
        const pos = getCurrentPosition(snapshotRef.current);

        if (currentSelected && currentSelected !== drag.from) {
          const clickedPiece = pos.position[drag.from];
          const isOwnPieceInPlay =
            snapshotRef.current.mode === "play" &&
            clickedPiece &&
            getPieceColor(clickedPiece) === pos.turn;

          if (isOwnPieceInPlay) {
            // Smoothly switch selection to another own piece without showing an illegal-move error
            setSelectedSquare(drag.from);
            return;
          }

          const movedOk = applyMove(currentSelected, drag.from);
          if (!movedOk && snapshotRef.current.mode === "setup" && clickedPiece) {
            setSelectedSquare(drag.from);
          }
          return;
        }

        if (currentSelected === drag.from) {
          setSelectedSquare(null);
        } else {
          setSelectedSquare(drag.from);
        }
        return;
      }

      if (hit.inside && hit.square) {
        if (hit.square !== drag.from) {
          applyMove(drag.from, hit.square);
        }
      } else if (snapshotRef.current.mode === "setup") {
        // Dropped outside board in Setup Mode -> delete piece
        deletePieceOnSquare(drag.from);
      }
      // In Play Mode, dropping outside simply snaps the piece back cleanly!
    };

    const handlePointerCancel = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      setActiveDrag(null);
      setHoverSquare(null);
      setIsDeletingOutside(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [
    applyMove,
    deletePieceOnSquare,
    getSquareAtPoint,
    placePieceOnSquare,
    publishCursor,
    toggleBoardArrow,
    toggleHighlightSquare,
  ]);

  const handleStartPaletteDrag = useCallback(
    (piece: PieceCode, pointerId: number, clientX: number, clientY: number) => {
      if (snapshotRef.current.mode !== "setup") return;
      const boardWidth = boardRef.current?.getBoundingClientRect().width ?? 512;
      setFloatingPieceSize(Math.round(boardWidth / 8));
      setSelectedSquare(null);
      setActiveDrag({
        kind: "palette",
        piece,
        pointerId,
        startX: clientX,
        startY: clientY,
        clientX,
        clientY,
        moved: false,
      });
    },
    []
  );

  const handleBoardPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pendingPromotion) return;
      const hit = getSquareAtPoint(e.clientX, e.clientY);
      if (!hit.square) return;

      // Right-click (button 2): always draw arrows or highlight squares
      if (e.button === 2) {
        e.preventDefault();
        const color = resolveRightClickColor(e, activeColorRef.current);
        setSelectedSquare(null);
        setActiveDrag({
          kind: "arrow",
          from: hit.square,
          current: hit.square,
          color,
          pointerId: e.pointerId,
        });
        return;
      }

      if (e.button !== 0) return;

      const tool = activeToolRef.current;
      const stamp = stampPieceRef.current;
      const current = snapshotRef.current;
      const pos = getCurrentPosition(current);

      // Arrow draw mode
      if (tool === "arrow") {
        e.preventDefault();
        setSelectedSquare(null);
        setActiveDrag({
          kind: "arrow",
          from: hit.square,
          current: hit.square,
          color: activeColorRef.current,
          pointerId: e.pointerId,
        });
        return;
      }

      // Highlight square mode
      if (tool === "highlight") {
        e.preventDefault();
        setSelectedSquare(null);
        toggleHighlightSquare(hit.square, activeColorRef.current);
        return;
      }

      // Eraser mode (Setup Mode only)
      if (tool === "erase") {
        e.preventDefault();
        if (current.mode === "setup") {
          deletePieceOnSquare(hit.square);
        }
        return;
      }

      // Stamp mode (spare piece selected in Setup Mode)
      if (stamp && current.mode === "setup") {
        e.preventDefault();
        placePieceOnSquare(stamp, hit.square, true);
        return;
      }

      // Normal Move mode
      const piece = pos.position[hit.square];
      const currentSelected = selectedSquareRef.current;

      if (!piece) {
        if (currentSelected) {
          const ok = applyMove(currentSelected, hit.square);
          if (!ok && current.mode === "play") {
            setSelectedSquare(null);
          }
        }
        return;
      }

      // In Play Mode, if clicking an enemy piece while our piece is selected, attempt capture
      if (
        current.mode === "play" &&
        currentSelected &&
        getPieceColor(piece) !== pos.turn
      ) {
        applyMove(currentSelected, hit.square);
        return;
      }

      // In Play Mode, block moving the opponent's piece or moving after game over
      if (current.mode === "play") {
        const statusNow = getRulesStatus(pos);
        if (statusNow.isGameOver) {
          triggerIllegalFeedback("Game over — start a new game or undo to continue.");
          return;
        }
        if (getPieceColor(piece) !== pos.turn) {
          triggerIllegalFeedback(
            `It is ${pos.turn === "w" ? "White" : "Black"}'s turn to move.`
          );
          return;
        }
      }

      e.preventDefault();
      const boardWidth = boardRef.current?.getBoundingClientRect().width ?? 512;
      setFloatingPieceSize(Math.round(boardWidth / 8));

      setActiveDrag({
        kind: "board",
        from: hit.square,
        piece,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        clientX: e.clientX,
        clientY: e.clientY,
        moved: false,
      });
    },
    [
      applyMove,
      deletePieceOnSquare,
      getSquareAtPoint,
      pendingPromotion,
      placePieceOnSquare,
      toggleHighlightSquare,
      triggerIllegalFeedback,
    ]
  );

  const handleBoardPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activeDragRef.current) return;
      const hit = getSquareAtPoint(e.clientX, e.clientY);
      publishCursor({
        square: hit.square,
        x: hit.x,
        y: hit.y,
        active: hit.inside,
      });
    },
    [getSquareAtPoint, publishCursor]
  );

  const handleBoardPointerLeave = useCallback(() => {
    if (activeDragRef.current) return;
    publishCursor({ square: null, x: 0.5, y: 0.5, active: false });
  }, [publishCursor]);

  const handleChangeMode = useCallback(
    (nextMode: BoardMode) => {
      if (nextMode === snapshotRef.current.mode) return;
      setIllegalToast(null);
      setSelectedSquare(null);
      setPendingPromotion(null);

      if (nextMode === "play") {
        // Sync the custom Setup Mode position into chess.js via its FEN!
        const pos = getCurrentPosition(snapshotRef.current);
        const synced = syncStateForPlayMode(pos);
        if (!synced.ok) {
          setModeNotice(synced.error);
          return;
        }
        setStampPiece(null);
        setActiveTool((prev) => (prev === "erase" ? "move" : prev));
        setModeNotice(null);
        pushPositionFen(synced.state, { mode: "play" });
        return;
      }

      setModeNotice(null);
      commitWithDelta(
        (prev) => ({
          ...prev,
          version: prev.version + 1,
          updatedAt: Date.now(),
          updatedBy: clientId,
          mode: "setup",
        }),
        (prev, next) => ({
          type: "mode_change",
          baseVersion: prev.version,
          version: next.version,
          updatedAt: next.updatedAt,
          mode: "setup",
        })
      );
    },
    [clientId, commitWithDelta, pushPositionFen]
  );

  const handleChangeTurn = useCallback(
    (turn: Color) => {
      if (snapshotRef.current.mode !== "setup") return;
      const pos = getCurrentPosition(snapshotRef.current);
      if (pos.turn === turn) return;
      pushPositionFen({
        ...pos,
        turn,
        enPassant: "-",
        lastSan: null,
      });
    },
    [pushPositionFen]
  );

  const handleUndo = useCallback(() => {
    const current = snapshotRef.current;
    if (current.historyIndex <= 0) return;
    setSelectedSquare(null);
    setPendingPromotion(null);
    setModeNotice(null);
    setIllegalToast(null);
    commitWithDelta(
      (prev) => ({
        ...prev,
        version: prev.version + 1,
        updatedAt: Date.now(),
        updatedBy: clientId,
        historyIndex: Math.max(0, prev.historyIndex - 1),
      }),
      (prev, next) => ({
        type: "history_step",
        baseVersion: prev.version,
        version: next.version,
        updatedAt: next.updatedAt,
        historyIndex: next.historyIndex,
      })
    );
  }, [clientId, commitWithDelta]);

  const handleRedo = useCallback(() => {
    const current = snapshotRef.current;
    if (current.historyIndex >= current.history.length - 1) return;
    setSelectedSquare(null);
    setPendingPromotion(null);
    setModeNotice(null);
    setIllegalToast(null);
    commitWithDelta(
      (prev) => ({
        ...prev,
        version: prev.version + 1,
        updatedAt: Date.now(),
        updatedBy: clientId,
        historyIndex: Math.min(prev.history.length - 1, prev.historyIndex + 1),
      }),
      (prev, next) => ({
        type: "history_step",
        baseVersion: prev.version,
        version: next.version,
        updatedAt: next.updatedAt,
        historyIndex: next.historyIndex,
      })
    );
  }, [clientId, commitWithDelta]);

  // Keyboard shortcuts: Undo/Redo & Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === "Escape") {
        setSelectedSquare(null);
        setStampPiece(null);
        setPendingPromotion(null);
        setActiveTool("move");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRedo, handleUndo]);

  const handleStartPosition = useCallback(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
    setModeNotice(null);
    setIllegalToast(null);
    pushPositionFen(createStartPositionState(), {
      arrows: [],
      highlights: [],
    });
  }, [pushPositionFen]);

  const handleClearBoard = useCallback(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
    setModeNotice(null);
    setIllegalToast(null);
    pushPositionFen(createEmptyPositionState("w"), {
      mode: "setup",
      arrows: [],
      highlights: [],
    });
  }, [pushPositionFen]);

  const handleClearArrows = useCallback(() => {
    if (
      snapshotRef.current.arrows.length === 0 &&
      snapshotRef.current.highlights.length === 0
    ) {
      return;
    }
    commitWithDelta(
      (prev) => ({
        ...prev,
        version: prev.version + 1,
        updatedAt: Date.now(),
        updatedBy: clientId,
        arrows: [],
        highlights: [],
      }),
      (prev, next) => ({
        type: "annotations_update",
        baseVersion: prev.version,
        version: next.version,
        updatedAt: next.updatedAt,
        arrows: [],
        highlights: [],
      })
    );
  }, [clientId, commitWithDelta]);

  const handleLoadFen = useCallback(
    (fen: string) => {
      const parsed = fenToPositionState(fen);
      if (!parsed.ok) return;
      setSelectedSquare(null);
      setPendingPromotion(null);
      setModeNotice(null);
      setIllegalToast(null);
      const synced = syncStateForPlayMode(parsed.state);
      const isPlayLegal = synced.ok && validateForPlayMode(parsed.state).ok;
      pushPositionFen(isPlayLegal ? synced.state : parsed.state, {
        mode: isPlayLegal ? snapshotRef.current.mode : "setup",
        arrows: [],
        highlights: [],
      });
    },
    [pushPositionFen]
  );

  const handleLoadPreset = useCallback(
    (preset: TeachingPreset) => {
      const parsed = fenToPositionState(preset.fen);
      if (!parsed.ok) return;
      setSelectedSquare(null);
      setPendingPromotion(null);
      setModeNotice(null);
      setIllegalToast(null);
      setStampPiece(null);
      const synced = syncStateForPlayMode(parsed.state);
      const targetMode = preset.recommendedMode ?? "play";
      const usePlay = targetMode === "play" && synced.ok;
      pushPositionFen(usePlay ? synced.state : parsed.state, {
        mode: usePlay ? "play" : "setup",
        arrows: preset.arrows ?? [],
        highlights: preset.highlights ?? [],
      });
    },
    [pushPositionFen]
  );

  const handleSelectStamp = useCallback((piece: PieceCode | null) => {
    setStampPiece(piece);
    if (piece) setActiveTool("move");
  }, []);

  const handleSelectErase = useCallback(() => {
    setStampPiece(null);
    setSelectedSquare(null);
    setActiveTool((prev) => (prev === "erase" ? "move" : "erase"));
  }, []);

  const handleSwitchToSetupMode = useCallback(() => {
    handleChangeMode("setup");
  }, [handleChangeMode]);

  const handleChangeTool = useCallback((tool: InteractionTool) => {
    setStampPiece(null);
    setSelectedSquare(null);
    setActiveTool(tool);
  }, []);

  const handleFlipBoard = useCallback(() => {
    setFlipped((f) => !f);
  }, []);

  const handleOpenFenModal = useCallback(() => {
    setFenModalOpen(true);
  }, []);

  const handleCancelPromotion = useCallback(() => {
    setPendingPromotion(null);
  }, []);

  const handleSelectPromotion = useCallback(
    (piece: Exclude<PieceType, "p" | "k">) => {
      if (pendingPromotion) {
        applyMove(pendingPromotion.from, pendingPromotion.to, piece);
      }
    },
    [applyMove, pendingPromotion]
  );

  const previewArrow: PreviewArrow | null =
    activeDrag?.kind === "arrow" && activeDrag.from !== activeDrag.current
      ? {
          from: activeDrag.from,
          to: activeDrag.current,
          color: activeDrag.color,
        }
      : null;

  const cursorClass =
    activeTool === "arrow" || activeTool === "highlight"
      ? "cursor-crosshair"
      : activeTool === "erase"
        ? "cursor-cell"
        : stampPiece && snapshot.mode === "setup"
          ? "cursor-copy"
          : activeDrag && activeDrag.kind !== "arrow" && activeDrag.moved
            ? "cursor-grabbing"
            : "cursor-grab";

  const hasAnnotations =
    snapshot.arrows.length > 0 || snapshot.highlights.length > 0;

  // Determine subtle top alert banner (illegal toast > game over > check)
  const gameStatusBanner = useMemo(() => {
    if (illegalToast) {
      return {
        tone: "illegal" as const,
        text: illegalToast,
        showRestart: false,
      };
    }
    if (snapshot.mode !== "play" || !rulesStatus?.valid) return null;
    if (rulesStatus.isCheckmate) {
      return {
        tone: "mate" as const,
        text: `Checkmate — ${rulesStatus.winner === "w" ? "White" : "Black"} wins!`,
        showRestart: true,
      };
    }
    if (rulesStatus.isStalemate) {
      return {
        tone: "draw" as const,
        text: "Draw — Stalemate",
        showRestart: true,
      };
    }
    if (rulesStatus.isInsufficientMaterial) {
      return {
        tone: "draw" as const,
        text: "Draw — Insufficient material",
        showRestart: true,
      };
    }
    if (rulesStatus.isThreefoldRepetition) {
      return {
        tone: "draw" as const,
        text: "Draw — Threefold repetition",
        showRestart: true,
      };
    }
    if (rulesStatus.isDrawByFiftyMoves) {
      return {
        tone: "draw" as const,
        text: "Draw — Fifty-move rule",
        showRestart: true,
      };
    }
    if (rulesStatus.isCheck) {
      return {
        tone: "check" as const,
        text: `Check! ${rulesStatus.turn === "w" ? "White" : "Black"}'s king is attacked.`,
        showRestart: false,
      };
    }
    return null;
  }, [illegalToast, rulesStatus, snapshot.mode]);

  return (
    <div className="flex min-h-screen flex-col">
      <RoomHeader
        roomId={roomId}
        displayName={displayName}
        myAccent={accent}
        onChangeName={handleChangeName}
        transport={transport}
        status={status}
        errorDetail={errorDetail}
        peers={peers}
      />

      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col items-center justify-center px-3 py-4 sm:px-6 sm:py-6">
        <div className="grid w-full grid-cols-1 items-start gap-4 lg:grid-cols-[124px_minmax(0,1fr)_292px] lg:gap-5 xl:grid-cols-[136px_minmax(0,660px)_312px] xl:justify-center">
          {/* Left: Spare Pieces Palette */}
          <div className="order-2 lg:order-1">
            <PiecePalette
              mode={snapshot.mode}
              activeTool={activeTool}
              stampPiece={stampPiece}
              onSelectStamp={handleSelectStamp}
              onSelectErase={handleSelectErase}
              onSwitchToSetupMode={handleSwitchToSetupMode}
              onStartPaletteDrag={handleStartPaletteDrag}
            />
          </div>

          {/* Center: Chessboard */}
          <div className="order-1 mx-auto w-full max-w-[660px] lg:order-2">
            {/* Subtle status / illegal move toast banner */}
            {gameStatusBanner && (
              <div className="mb-2.5 flex items-center justify-center">
                <div
                  role="status"
                  aria-live="polite"
                  className={`animate-subtle-pop inline-flex flex-wrap items-center justify-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-lg backdrop-blur ${
                    gameStatusBanner.tone === "mate"
                      ? "border-red-500/50 bg-red-950/85 text-red-100"
                      : gameStatusBanner.tone === "check"
                        ? "border-red-400/50 bg-red-950/80 text-red-100"
                        : gameStatusBanner.tone === "draw"
                          ? "border-sky-400/45 bg-sky-950/80 text-sky-100"
                          : "border-amber-400/45 bg-amber-950/85 text-amber-100"
                  }`}
                >
                  {gameStatusBanner.tone === "mate" ? (
                    <Crown className="h-3.5 w-3.5 text-amber-300" />
                  ) : gameStatusBanner.tone === "draw" ? (
                    <Handshake className="h-3.5 w-3.5 text-sky-300" />
                  ) : (
                    <AlertTriangle
                      className={`h-3.5 w-3.5 ${
                        gameStatusBanner.tone === "check"
                          ? "text-red-300"
                          : "text-amber-300"
                      }`}
                    />
                  )}
                  <span>{gameStatusBanner.text}</span>
                  {gameStatusBanner.showRestart && (
                    <button
                      type="button"
                      onClick={handleStartPosition}
                      className="ml-1 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white transition hover:bg-white/25"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>New game</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Subtle active-stamp banner in Setup Mode */}
            {!gameStatusBanner && stampPiece && snapshot.mode === "setup" && (
              <div className="mb-2 flex items-center justify-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-100">
                  <div className="h-4 w-4">
                    <ChessPiece piece={stampPiece} />
                  </div>
                  <span>Click any square to place (click same piece to remove)</span>
                  <button
                    type="button"
                    onClick={() => setStampPiece(null)}
                    className="ml-1 font-semibold text-emerald-300 hover:text-white"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

            <ChessBoard
              boardRef={boardRef}
              position={currentPos.position}
              flipped={flipped}
              theme={boardTheme}
              lastMove={currentPos.lastMove}
              selectedSquare={selectedSquare}
              hoverSquare={hoverSquare}
              draggingFromSquare={
                activeDrag?.kind === "board" && activeDrag.moved
                  ? activeDrag.from
                  : null
              }
              isDeletingOutside={isDeletingOutside}
              isShaking={isShaking}
              checkSquare={rulesStatus?.checkSquare ?? null}
              legalTargets={legalTargets}
              arrows={snapshot.arrows}
              previewArrow={previewArrow}
              highlights={snapshot.highlights}
              remoteCursors={remoteCursors}
              cursorClass={cursorClass}
              pendingPromotion={pendingPromotion}
              onSelectPromotion={handleSelectPromotion}
              onCancelPromotion={handleCancelPromotion}
              onBoardPointerDown={handleBoardPointerDown}
              onBoardPointerMove={handleBoardPointerMove}
              onBoardPointerLeave={handleBoardPointerLeave}
            />

            {/* Quiet bottom helper line */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
              <span>
                {snapshot.mode === "setup"
                  ? "Setup Mode · Drag pieces anywhere or off the board to delete"
                  : `Play Mode · ${currentPos.turn === "w" ? "White" : "Black"} to move${
                      currentPos.lastSan ? ` · Last: ${currentPos.lastSan}` : ""
                    }`}
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {flipped ? "Viewing as Black" : "Viewing as White"}
              </span>
            </div>
          </div>

          {/* Right: Teaching Controls Sidebar */}
          <div className="order-3">
            <TeachingSidebar
              mode={snapshot.mode}
              turn={currentPos.turn}
              rulesStatus={rulesStatus}
              modeNotice={modeNotice}
              activeTool={activeTool}
              activeColor={activeColor}
              boardTheme={boardTheme}
              canUndo={snapshot.historyIndex > 0}
              canRedo={snapshot.historyIndex < snapshot.history.length - 1}
              historyIndex={snapshot.historyIndex}
              historyLength={snapshot.history.length}
              hasAnnotations={hasAnnotations}
              currentFen={currentFen}
              onChangeMode={handleChangeMode}
              onChangeTurn={handleChangeTurn}
              onChangeTool={handleChangeTool}
              onChangeColor={setActiveColor}
              onChangeTheme={handleChangeTheme}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onStartPosition={handleStartPosition}
              onClearBoard={handleClearBoard}
              onFlipBoard={handleFlipBoard}
              onClearArrows={handleClearArrows}
              onOpenFenModal={handleOpenFenModal}
            />
          </div>
        </div>
      </main>

      {/* Floating dragged piece (board or palette) */}
      {activeDrag && activeDrag.kind !== "arrow" && activeDrag.moved && (
        <div
          className="pointer-events-none fixed z-[9999]"
          style={{
            left: activeDrag.clientX,
            top: activeDrag.clientY,
            width: floatingPieceSize,
            height: floatingPieceSize,
            transform: "translate(-50%, -55%) scale(1.12)",
            opacity: isDeletingOutside ? 0.55 : 0.96,
            filter: isDeletingOutside
              ? "drop-shadow(0 0 12px rgba(251, 113, 133, 0.75))"
              : "drop-shadow(0 10px 18px rgba(0, 0, 0, 0.5))",
          }}
        >
          <ChessPiece piece={activeDrag.piece} />
        </div>
      )}

      <FenModal
        isOpen={fenModalOpen}
        currentFen={currentFen}
        onClose={() => setFenModalOpen(false)}
        onLoadFen={handleLoadFen}
        onLoadPreset={handleLoadPreset}
      />
    </div>
  );
}
