"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  pushHistoryPosition,
  toggleArrow,
  tryLegalMove,
  validateForRulesMode,
} from "@/lib/chess";
import {
  loadStoredDisplayName,
  sanitizeDisplayName,
  saveStoredDisplayName,
} from "@/lib/room";
import {
  loadLocalRoomSnapshot,
  saveLocalRoomSnapshot,
  useRoomSync,
} from "@/hooks/useRoomSync";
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

export function RoomWorkspace({ roomId }: RoomWorkspaceProps) {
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
        snapshotRef.current = cached;
        setSnapshot(cached);
      }
    });
  }, [roomId]);

  const handleRemoteSnapshot = useCallback(
    (incoming: RoomSnapshot) => {
      const current = snapshotRef.current;
      const isNewer =
        incoming.version > current.version ||
        (incoming.version === current.version &&
          incoming.updatedAt > current.updatedAt);

      if (!isNewer) return;

      snapshotRef.current = incoming;
      setSnapshot(incoming);
      saveLocalRoomSnapshot(roomId, incoming);
      setPendingPromotion(null);
      setModeNotice(null);
    },
    [roomId]
  );

  const {
    clientId,
    accent,
    transport,
    status,
    peers,
    remoteCursors,
    publishSnapshot,
    publishCursor,
  } = useRoomSync({
    roomId,
    displayName,
    snapshotRef,
    onRemoteSnapshot: handleRemoteSnapshot,
  });

  const commitSnapshot = useCallback(
    (updater: (prev: RoomSnapshot) => RoomSnapshot) => {
      const next = updater(snapshotRef.current);
      if (next === snapshotRef.current) return;
      snapshotRef.current = next;
      setSnapshot(next);
      publishSnapshot(next);
    },
    [publishSnapshot]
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
    () => (snapshot.mode === "rules" ? getRulesStatus(currentPos) : null),
    [snapshot.mode, currentPos]
  );

  const legalTargets = useMemo(() => {
    if (snapshot.mode !== "rules" || !selectedSquare) return [];
    const piece = currentPos.position[selectedSquare];
    if (!piece || getPieceColor(piece) !== currentPos.turn) return [];
    return getLegalTargetsFromSquare(currentPos, selectedSquare);
  }, [snapshot.mode, selectedSquare, currentPos]);

  const getSquareAtPoint = useCallback(
    (clientX: number, clientY: number): { square: Square | null; inside: boolean; x: number; y: number } => {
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

  const pushPosition = useCallback(
    (nextPos: BoardPositionState) => {
      setModeNotice(null);
      commitSnapshot((prev) => pushHistoryPosition(prev, nextPos, clientId));
    },
    [clientId, commitSnapshot]
  );

  const applyMove = useCallback(
    (from: Square, to: Square, promotion?: Exclude<PieceType, "p" | "k">) => {
      if (from === to) return false;
      const current = snapshotRef.current;
      const pos = getCurrentPosition(current);
      const movingPiece = pos.position[from];
      if (!movingPiece) return false;

      if (current.mode === "rules") {
        const result = tryLegalMove(pos, from, to, promotion);
        if (result.ok) {
          setPendingPromotion(null);
          setSelectedSquare(null);
          pushPosition(result.nextState);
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
        if (result.reason) {
          setModeNotice(result.reason);
        }
        return false;
      }

      // Free Mode: move any piece anywhere!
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
      };

      setSelectedSquare(null);
      pushPosition(nextPos);
      return true;
    },
    [pushPosition]
  );

  const placePieceOnSquare = useCallback(
    (piece: PieceCode, target: Square, toggleIfIdentical = false) => {
      const current = snapshotRef.current;
      if (current.mode !== "free") return;
      const pos = getCurrentPosition(current);
      const nextMap: BoardMap = { ...pos.position };

      if (toggleIfIdentical && nextMap[target] === piece) {
        delete nextMap[target];
      } else {
        nextMap[target] = piece;
      }

      pushPosition({
        position: nextMap,
        turn: pos.turn,
        castling: normalizeCastling(pos.castling, nextMap),
        enPassant: "-",
        halfMove: pos.halfMove,
        fullMove: pos.fullMove,
        lastMove: null,
      });
    },
    [pushPosition]
  );

  const deletePieceOnSquare = useCallback(
    (target: Square) => {
      const current = snapshotRef.current;
      if (current.mode !== "free") return;
      const pos = getCurrentPosition(current);
      if (!pos.position[target]) return;

      const nextMap: BoardMap = { ...pos.position };
      delete nextMap[target];

      setSelectedSquare((prev) => (prev === target ? null : prev));
      pushPosition({
        position: nextMap,
        turn: pos.turn,
        castling: normalizeCastling(pos.castling, nextMap),
        enPassant: "-",
        halfMove: pos.halfMove,
        fullMove: pos.fullMove,
        lastMove: null,
      });
    },
    [pushPosition]
  );

  const toggleHighlightSquare = useCallback(
    (square: Square, color: AnnotationColor) => {
      commitSnapshot((prev) => {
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
      });
    },
    [clientId, commitSnapshot]
  );

  const toggleBoardArrow = useCallback(
    (from: Square, to: Square, color: AnnotationColor) => {
      commitSnapshot((prev) => ({
        ...prev,
        version: prev.version + 1,
        updatedAt: Date.now(),
        updatedBy: clientId,
        arrows: toggleArrow(prev.arrows, from, to, color),
      }));
    },
    [clientId, commitSnapshot]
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
        snapshotRef.current.mode === "free";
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
          // Click/tap toggles stamp tool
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
        // Click/tap behavior
        const currentSelected = selectedSquareRef.current;
        const pos = getCurrentPosition(snapshotRef.current);

        if (currentSelected && currentSelected !== drag.from) {
          const movedOk = applyMove(currentSelected, drag.from);
          if (!movedOk) {
            // If clicking a new valid piece (same turn in rules mode), switch selection
            const clickedPiece = pos.position[drag.from];
            if (
              clickedPiece &&
              (snapshotRef.current.mode === "free" ||
                getPieceColor(clickedPiece) === pos.turn)
            ) {
              setSelectedSquare(drag.from);
            } else {
              setSelectedSquare(null);
            }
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
      } else if (snapshotRef.current.mode === "free") {
        // Dropped outside board -> delete piece!
        deletePieceOnSquare(drag.from);
      }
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
      if (snapshotRef.current.mode !== "free") return;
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

      // Eraser mode (Free Mode only)
      if (tool === "erase") {
        e.preventDefault();
        if (current.mode === "free") {
          deletePieceOnSquare(hit.square);
        }
        return;
      }

      // Stamp mode (spare piece selected in palette)
      if (stamp && current.mode === "free") {
        e.preventDefault();
        placePieceOnSquare(stamp, hit.square, true);
        return;
      }

      // Normal Move mode
      const piece = pos.position[hit.square];
      const currentSelected = selectedSquareRef.current;

      if (!piece) {
        // Clicking empty square: if a piece is selected, move it here
        if (currentSelected) {
          applyMove(currentSelected, hit.square);
        }
        return;
      }

      // If in Rules Mode and clicking an enemy piece while we already have our piece selected, try capture!
      if (
        current.mode === "rules" &&
        currentSelected &&
        getPieceColor(piece) !== pos.turn
      ) {
        applyMove(currentSelected, hit.square);
        return;
      }

      // In Rules Mode, only allow dragging the side to move
      if (current.mode === "rules" && getPieceColor(piece) !== pos.turn) {
        return;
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
      if (nextMode === "rules") {
        const pos = getCurrentPosition(snapshotRef.current);
        const check = validateForRulesMode(pos);
        if (!check.ok) {
          setModeNotice(check.error);
          return;
        }
        setStampPiece(null);
        setActiveTool((prev) => (prev === "erase" ? "move" : prev));
      }
      setModeNotice(null);
      setSelectedSquare(null);
      setPendingPromotion(null);
      commitSnapshot((prev) => ({
        ...prev,
        version: prev.version + 1,
        updatedAt: Date.now(),
        updatedBy: clientId,
        mode: nextMode,
      }));
    },
    [clientId, commitSnapshot]
  );

  const handleChangeTurn = useCallback(
    (turn: Color) => {
      const pos = getCurrentPosition(snapshotRef.current);
      if (pos.turn === turn) return;
      pushPosition({
        ...pos,
        turn,
        enPassant: "-",
      });
    },
    [pushPosition]
  );

  const handleUndo = useCallback(() => {
    const current = snapshotRef.current;
    if (current.historyIndex <= 0) return;
    setSelectedSquare(null);
    setPendingPromotion(null);
    setModeNotice(null);
    commitSnapshot((prev) => ({
      ...prev,
      version: prev.version + 1,
      updatedAt: Date.now(),
      updatedBy: clientId,
      historyIndex: Math.max(0, prev.historyIndex - 1),
    }));
  }, [clientId, commitSnapshot]);

  const handleRedo = useCallback(() => {
    const current = snapshotRef.current;
    if (current.historyIndex >= current.history.length - 1) return;
    setSelectedSquare(null);
    setPendingPromotion(null);
    setModeNotice(null);
    commitSnapshot((prev) => ({
      ...prev,
      version: prev.version + 1,
      updatedAt: Date.now(),
      updatedBy: clientId,
      historyIndex: Math.min(prev.history.length - 1, prev.historyIndex + 1),
    }));
  }, [clientId, commitSnapshot]);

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
    commitSnapshot((prev) => {
      const next = pushHistoryPosition(prev, createStartPositionState(), clientId);
      return {
        ...next,
        arrows: [],
        highlights: [],
      };
    });
  }, [clientId, commitSnapshot]);

  const handleClearBoard = useCallback(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
    setModeNotice(null);
    commitSnapshot((prev) => {
      const next = pushHistoryPosition(prev, createEmptyPositionState("w"), clientId);
      return {
        ...next,
        mode: "free",
        arrows: [],
        highlights: [],
      };
    });
  }, [clientId, commitSnapshot]);

  const handleClearArrows = useCallback(() => {
    if (
      snapshotRef.current.arrows.length === 0 &&
      snapshotRef.current.highlights.length === 0
    ) {
      return;
    }
    commitSnapshot((prev) => ({
      ...prev,
      version: prev.version + 1,
      updatedAt: Date.now(),
      updatedBy: clientId,
      arrows: [],
      highlights: [],
    }));
  }, [clientId, commitSnapshot]);

  const handleLoadFen = useCallback(
    (fen: string) => {
      const parsed = fenToPositionState(fen);
      if (!parsed.ok) return;
      setSelectedSquare(null);
      setPendingPromotion(null);
      setModeNotice(null);
      const validRules = validateForRulesMode(parsed.state).ok;
      commitSnapshot((prev) => {
        const next = pushHistoryPosition(prev, parsed.state, clientId);
        return {
          ...next,
          mode: validRules ? prev.mode : "free",
          arrows: [],
          highlights: [],
        };
      });
    },
    [clientId, commitSnapshot]
  );

  const handleLoadPreset = useCallback(
    (preset: TeachingPreset) => {
      const parsed = fenToPositionState(preset.fen);
      if (!parsed.ok) return;
      setSelectedSquare(null);
      setPendingPromotion(null);
      setModeNotice(null);
      setStampPiece(null);
      const targetMode = preset.recommendedMode ?? "free";
      const safeMode =
        targetMode === "rules" && validateForRulesMode(parsed.state).ok
          ? "rules"
          : "free";
      commitSnapshot((prev) => {
        const next = pushHistoryPosition(prev, parsed.state, clientId);
        return {
          ...next,
          mode: safeMode,
          arrows: preset.arrows ?? [],
          highlights: preset.highlights ?? [],
        };
      });
    },
    [clientId, commitSnapshot]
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
        : stampPiece && snapshot.mode === "free"
          ? "cursor-copy"
          : activeDrag && activeDrag.kind !== "arrow" && activeDrag.moved
            ? "cursor-grabbing"
            : "cursor-grab";

  const hasAnnotations =
    snapshot.arrows.length > 0 || snapshot.highlights.length > 0;

  return (
    <div className="flex min-h-screen flex-col">
      <RoomHeader
        roomId={roomId}
        displayName={displayName}
        myAccent={accent}
        onChangeName={handleChangeName}
        transport={transport}
        status={status}
        peers={peers}
      />

      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col items-center justify-center px-3 py-4 sm:px-6 sm:py-6">
        <div className="grid w-full grid-cols-1 items-start gap-4 lg:grid-cols-[124px_minmax(0,1fr)_292px] lg:gap-5 xl:grid-cols-[136px_minmax(0,660px)_312px] xl:justify-center">
          {/* Left: Spare Pieces Palette (below board on mobile via order) */}
          <div className="order-2 lg:order-1">
            <PiecePalette
              mode={snapshot.mode}
              activeTool={activeTool}
              stampPiece={stampPiece}
              onSelectStamp={(piece) => {
                setStampPiece(piece);
                if (piece) setActiveTool("move");
              }}
              onSelectErase={() => {
                setStampPiece(null);
                setSelectedSquare(null);
                setActiveTool((prev) => (prev === "erase" ? "move" : "erase"));
              }}
              onSwitchToFreeMode={() => handleChangeMode("free")}
              onStartPaletteDrag={handleStartPaletteDrag}
            />
          </div>

          {/* Center: Chessboard */}
          <div className="order-1 mx-auto w-full max-w-[660px] lg:order-2">
            {/* Subtle active-stamp banner above board */}
            {stampPiece && snapshot.mode === "free" && (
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
              checkSquare={rulesStatus?.checkSquare ?? null}
              legalTargets={legalTargets}
              arrows={snapshot.arrows}
              previewArrow={previewArrow}
              highlights={snapshot.highlights}
              remoteCursors={remoteCursors}
              cursorClass={cursorClass}
              pendingPromotion={pendingPromotion}
              onSelectPromotion={(piece) => {
                if (pendingPromotion) {
                  applyMove(pendingPromotion.from, pendingPromotion.to, piece);
                }
              }}
              onCancelPromotion={() => setPendingPromotion(null)}
              onBoardPointerDown={handleBoardPointerDown}
              onBoardPointerMove={handleBoardPointerMove}
              onBoardPointerLeave={handleBoardPointerLeave}
            />

            {/* Quiet bottom helper line */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
              <span>
                {snapshot.mode === "free"
                  ? "Free Mode · Drag pieces anywhere or off the board to delete"
                  : `Normal Rules · ${currentPos.turn === "w" ? "White" : "Black"} to move`}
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
              onChangeTool={(tool) => {
                setStampPiece(null);
                setSelectedSquare(null);
                setActiveTool(tool);
              }}
              onChangeColor={setActiveColor}
              onChangeTheme={handleChangeTheme}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onStartPosition={handleStartPosition}
              onClearBoard={handleClearBoard}
              onFlipBoard={() => setFlipped((f) => !f)}
              onClearArrows={handleClearArrows}
              onOpenFenModal={() => setFenModalOpen(true)}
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
