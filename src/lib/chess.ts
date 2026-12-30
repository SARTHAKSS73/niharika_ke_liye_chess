import { Chess, type Square as ChessJsSquare } from "chess.js";
import type {
  AnnotationColor,
  BoardArrow,
  BoardMap,
  BoardMode,
  BoardPositionState,
  BoardTheme,
  Color,
  FileChar,
  PieceCode,
  PieceType,
  RankChar,
  RoomSnapshot,
  RulesStatus,
  Square,
  TeachingPreset,
} from "./types";

export const FILES: readonly FileChar[] = ["a", "b", "c", "d", "e", "f", "g", "h"];
export const RANKS: readonly RankChar[] = ["8", "7", "6", "5", "4", "3", "2", "1"];

export const WHITE_PIECES: readonly PieceCode[] = ["wK", "wQ", "wR", "wB", "wN", "wP"];
export const BLACK_PIECES: readonly PieceCode[] = ["bK", "bQ", "bR", "bB", "bN", "bP"];

export const PIECE_LABELS: Record<PieceCode, string> = {
  wK: "White King",
  wQ: "White Queen",
  wR: "White Rook",
  wB: "White Bishop",
  wN: "White Knight",
  wP: "White Pawn",
  bK: "Black King",
  bQ: "Black Queen",
  bR: "Black Rook",
  bB: "Black Bishop",
  bN: "Black Knight",
  bP: "Black Pawn",
};

export const ANNOTATION_COLORS: Record<
  AnnotationColor,
  { label: string; hex: string; fill: string; highlight: string; ring: string }
> = {
  emerald: {
    label: "Emerald",
    hex: "#34d399",
    fill: "rgba(52, 211, 153, 0.86)",
    highlight: "rgba(52, 211, 153, 0.42)",
    ring: "ring-emerald-400",
  },
  amber: {
    label: "Amber",
    hex: "#f59e0b",
    fill: "rgba(245, 158, 11, 0.88)",
    highlight: "rgba(245, 158, 11, 0.42)",
    ring: "ring-amber-400",
  },
  rose: {
    label: "Rose",
    hex: "#fb7185",
    fill: "rgba(251, 113, 133, 0.88)",
    highlight: "rgba(251, 113, 133, 0.44)",
    ring: "ring-rose-400",
  },
  sky: {
    label: "Sky",
    hex: "#38bdf8",
    fill: "rgba(56, 189, 248, 0.88)",
    highlight: "rgba(56, 189, 248, 0.42)",
    ring: "ring-sky-400",
  },
};

export const BOARD_THEMES: Record<
  BoardTheme,
  {
    label: string;
    light: string;
    dark: string;
    lightCoord: string;
    darkCoord: string;
    frameBorder: string;
  }
> = {
  emerald: {
    label: "Emerald",
    light: "#e6eadf",
    dark: "#5b826f",
    lightCoord: "#4f7261",
    darkCoord: "#e6eadf",
    frameBorder: "rgba(91, 130, 111, 0.38)",
  },
  walnut: {
    label: "Walnut",
    light: "#ebd9be",
    dark: "#956d4c",
    lightCoord: "#7d593d",
    darkCoord: "#ebd9be",
    frameBorder: "rgba(149, 109, 76, 0.42)",
  },
  slate: {
    label: "Slate",
    light: "#d9dfe5",
    dark: "#566879",
    lightCoord: "#465766",
    darkCoord: "#d9dfe5",
    frameBorder: "rgba(86, 104, 121, 0.42)",
  },
};

const CHAR_TO_PIECE: Record<string, PieceCode> = {
  K: "wK",
  Q: "wQ",
  R: "wR",
  B: "wB",
  N: "wN",
  P: "wP",
  k: "bK",
  q: "bQ",
  r: "bR",
  b: "bB",
  n: "bN",
  p: "bP",
};

const PIECE_TO_CHAR: Record<PieceCode, string> = {
  wK: "K",
  wQ: "Q",
  wR: "R",
  wB: "B",
  wN: "N",
  wP: "P",
  bK: "k",
  bQ: "q",
  bR: "r",
  bB: "b",
  bN: "n",
  bP: "p",
};

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const MAX_HISTORY_LENGTH = 160;

export function makeArrowId(from: Square, to: Square): string {
  return `${from}-${to}`;
}

export function normalizeBoardMode(raw: unknown): BoardMode {
  if (raw === "setup" || raw === "free") return "setup";
  return "play";
}

export function normalizeRoomSnapshot(raw: RoomSnapshot): RoomSnapshot {
  return {
    ...raw,
    mode: normalizeBoardMode(raw.mode),
  };
}

export function isLightSquare(square: Square): boolean {
  const fileIndex = FILES.indexOf(square[0] as FileChar);
  const rankNumber = Number(square[1]);
  return (fileIndex + rankNumber) % 2 === 0;
}

export function squareToCanonicalCoords(square: Square): { x: number; y: number } {
  const fileIndex = FILES.indexOf(square[0] as FileChar);
  const rankIndex = RANKS.indexOf(square[1] as RankChar);
  return { x: (fileIndex + 0.5) / 8, y: (rankIndex + 0.5) / 8 };
}

export function coordsToSquare(
  colIndex: number,
  rowIndex: number,
  flipped: boolean
): Square | null {
  if (colIndex < 0 || colIndex > 7 || rowIndex < 0 || rowIndex > 7) return null;
  const file = flipped ? FILES[7 - colIndex] : FILES[colIndex];
  const rank = flipped ? RANKS[7 - rowIndex] : RANKS[rowIndex];
  return `${file}${rank}` as Square;
}

export function squareToDisplayIndices(
  square: Square,
  flipped: boolean
): { col: number; row: number } {
  const fileIndex = FILES.indexOf(square[0] as FileChar);
  const rankIndex = RANKS.indexOf(square[1] as RankChar);
  return flipped
    ? { col: 7 - fileIndex, row: 7 - rankIndex }
    : { col: fileIndex, row: rankIndex };
}

export function isSquareOnBackRankForPawn(square: Square): boolean {
  return square[1] === "1" || square[1] === "8";
}

export function getPieceColor(piece: PieceCode): Color {
  return piece[0] as Color;
}

export function getPieceType(piece: PieceCode): PieceType {
  return piece[1].toLowerCase() as PieceType;
}

export function positionToPlacementFen(position: BoardMap): string {
  const rows: string[] = [];
  for (const rank of RANKS) {
    let empty = 0;
    let row = "";
    for (const file of FILES) {
      const sq = `${file}${rank}` as Square;
      const piece = position[sq];
      if (!piece) {
        empty += 1;
      } else {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        row += PIECE_TO_CHAR[piece];
      }
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }
  return rows.join("/");
}

export function normalizeCastling(castling: string, position: BoardMap): string {
  let out = "";
  if (castling.includes("K") && position.e1 === "wK" && position.h1 === "wR") out += "K";
  if (castling.includes("Q") && position.e1 === "wK" && position.a1 === "wR") out += "Q";
  if (castling.includes("k") && position.e8 === "bK" && position.h8 === "bR") out += "k";
  if (castling.includes("q") && position.e8 === "bK" && position.a8 === "bR") out += "q";
  return out || "-";
}

export function inferCastlingFromPosition(position: BoardMap): string {
  let out = "";
  if (position.e1 === "wK" && position.h1 === "wR") out += "K";
  if (position.e1 === "wK" && position.a1 === "wR") out += "Q";
  if (position.e8 === "bK" && position.h8 === "bR") out += "k";
  if (position.e8 === "bK" && position.a8 === "bR") out += "q";
  return out || "-";
}

export function boardStateToFen(state: BoardPositionState): string {
  const placement = positionToPlacementFen(state.position);
  const castling = normalizeCastling(state.castling, state.position);
  const ep = /^[a-h][36]$/.test(state.enPassant) ? state.enPassant : "-";
  const halfMove =
    Number.isFinite(state.halfMove) && state.halfMove >= 0
      ? Math.floor(state.halfMove)
      : 0;
  const fullMove =
    Number.isFinite(state.fullMove) && state.fullMove >= 1
      ? Math.floor(state.fullMove)
      : 1;
  return `${placement} ${state.turn} ${castling} ${ep} ${halfMove} ${fullMove}`;
}

export function chessInstanceToBoardMap(chess: Chess): BoardMap {
  const board = chess.board();
  const map: BoardMap = {};
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const cell = board[r][c];
      if (!cell) continue;
      map[cell.square as Square] = `${cell.color}${cell.type.toUpperCase()}` as PieceCode;
    }
  }
  return map;
}

export function fenToPositionState(
  rawInput: string
): { ok: true; state: BoardPositionState } | { ok: false; error: string } {
  const cleaned = rawInput.trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return { ok: false, error: "Paste a FEN string first." };
  }

  const parts = cleaned.split(" ");
  const placement = parts[0];
  const rows = placement.split("/");

  if (rows.length !== 8) {
    return { ok: false, error: "FEN placement must have 8 ranks separated by '/'." };
  }

  const position: BoardMap = {};
  for (let r = 0; r < 8; r += 1) {
    const row = rows[r];
    let fileIdx = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) {
        fileIdx += Number(ch);
      } else if (CHAR_TO_PIECE[ch]) {
        if (fileIdx > 7) {
          return { ok: false, error: `Rank ${8 - r} has more than 8 squares.` };
        }
        const square = `${FILES[fileIdx]}${RANKS[r]}` as Square;
        position[square] = CHAR_TO_PIECE[ch];
        fileIdx += 1;
      } else {
        return { ok: false, error: `Invalid character '${ch}' in rank ${8 - r}.` };
      }
    }
    if (fileIdx !== 8) {
      return { ok: false, error: `Rank ${8 - r} has ${fileIdx} squares instead of 8.` };
    }
  }

  let turn: Color = "w";
  if (parts[1] !== undefined) {
    if (parts[1] !== "w" && parts[1] !== "b") {
      return { ok: false, error: "Active color must be 'w' or 'b'." };
    }
    turn = parts[1];
  }

  let castling = inferCastlingFromPosition(position);
  if (parts[2] !== undefined) {
    if (parts[2] !== "-" && !/^[KQkq]+$/.test(parts[2])) {
      return { ok: false, error: "Invalid castling rights field." };
    }
    castling = parts[2] === "-" ? "-" : normalizeCastling(parts[2], position);
  }

  let enPassant = "-";
  if (parts[3] !== undefined) {
    if (parts[3] !== "-" && !/^[a-h][36]$/.test(parts[3])) {
      return { ok: false, error: "Invalid en passant square." };
    }
    enPassant = parts[3];
  }

  const halfMove =
    parts[4] !== undefined && /^\d+$/.test(parts[4]) ? Number(parts[4]) : 0;
  const fullMove =
    parts[5] !== undefined && /^\d+$/.test(parts[5]) && Number(parts[5]) >= 1
      ? Number(parts[5])
      : 1;

  const state: BoardPositionState = {
    position,
    turn,
    castling,
    enPassant,
    halfMove,
    fullMove,
    lastMove: null,
    lastSan: null,
  };

  const fullFen = boardStateToFen(state);
  return {
    ok: true,
    state: {
      ...state,
      playStartFen: fullFen,
      playMoves: [],
    },
  };
}

export function createStartPositionState(): BoardPositionState {
  const parsed = fenToPositionState(START_FEN);
  if (!parsed.ok) throw new Error("Invalid default START_FEN");
  return parsed.state;
}

export function createEmptyPositionState(turn: Color = "w"): BoardPositionState {
  return {
    position: {},
    turn,
    castling: "-",
    enPassant: "-",
    halfMove: 0,
    fullMove: 1,
    lastMove: null,
    playStartFen: `8/8/8/8/8/8/8/8 ${turn} - - 0 1`,
    playMoves: [],
    lastSan: null,
  };
}

export function createInitialSnapshot(): RoomSnapshot {
  return {
    version: 0,
    updatedAt: 0,
    updatedBy: "system",
    mode: "play",
    history: [createStartPositionState()],
    historyIndex: 0,
    arrows: [],
    highlights: [],
  };
}

export function getCurrentPosition(snapshot: RoomSnapshot): BoardPositionState {
  const idx = Math.max(0, Math.min(snapshot.historyIndex, snapshot.history.length - 1));
  return snapshot.history[idx] ?? createStartPositionState();
}

export function pushHistoryPosition(
  snapshot: RoomSnapshot,
  nextState: BoardPositionState,
  updatedBy: string
): RoomSnapshot {
  const truncated = snapshot.history.slice(0, snapshot.historyIndex + 1);
  truncated.push(nextState);
  const trimmed =
    truncated.length > MAX_HISTORY_LENGTH
      ? truncated.slice(truncated.length - MAX_HISTORY_LENGTH)
      : truncated;

  return {
    ...snapshot,
    version: snapshot.version + 1,
    updatedAt: Date.now(),
    updatedBy,
    history: trimmed,
    historyIndex: trimmed.length - 1,
  };
}

export function validateForPlayMode(
  state: BoardPositionState
): { ok: true; fen: string } | { ok: false; error: string } {
  let whiteKings = 0;
  let blackKings = 0;

  for (const [square, piece] of Object.entries(state.position) as [Square, PieceCode][]) {
    if (piece === "wK") whiteKings += 1;
    if (piece === "bK") blackKings += 1;
    if ((piece === "wP" || piece === "bP") && isSquareOnBackRankForPawn(square)) {
      return {
        ok: false,
        error: "Move pawns off the 1st and 8th ranks before switching to Play Mode.",
      };
    }
  }

  if (whiteKings !== 1 || blackKings !== 1) {
    return {
      ok: false,
      error: "Place exactly one White king and one Black king before switching to Play Mode.",
    };
  }

  const candidateFen = boardStateToFen(state);

  const checkOpponentKingSafety = (
    chess: Chess
  ): { ok: true; fen: string } | { ok: false; error: string } => {
    const turn = chess.turn();
    const opponent: Color = turn === "w" ? "b" : "w";
    let ownKingSq: ChessJsSquare | null = null;
    let oppKingSq: ChessJsSquare | null = null;
    const grid = chess.board();
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const cell = grid[r][c];
        if (!cell || cell.type !== "k") continue;
        if (cell.color === turn) ownKingSq = cell.square;
        else oppKingSq = cell.square;
      }
    }
    if (ownKingSq && oppKingSq) {
      const df = Math.abs(ownKingSq.charCodeAt(0) - oppKingSq.charCodeAt(0));
      const dr = Math.abs(Number(ownKingSq[1]) - Number(oppKingSq[1]));
      if (df <= 1 && dr <= 1) {
        return {
          ok: false,
          error: "Kings cannot stand next to each other before entering Play Mode.",
        };
      }
    }
    if (oppKingSq && chess.isAttacked(oppKingSq, turn)) {
      const oppLabel = opponent === "w" ? "White" : "Black";
      return {
        ok: false,
        error: `${oppLabel}'s king is already in check. Switch side to move or adjust the pieces before entering Play Mode.`,
      };
    }
    return { ok: true, fen: chess.fen() };
  };

  try {
    const chess = new Chess(candidateFen);
    return checkOpponentKingSafety(chess);
  } catch (err) {
    const fallbackFen = `${positionToPlacementFen(state.position)} ${state.turn} - - 0 ${Math.max(1, state.fullMove)}`;
    try {
      const chess = new Chess(fallbackFen);
      return checkOpponentKingSafety(chess);
    } catch {
      const message =
        err instanceof Error ? err.message : "Position is not legal for Play Mode.";
      if (message.toLowerCase().includes("king") || message.toLowerCase().includes("check")) {
        const opponent = state.turn === "w" ? "Black" : "White";
        return {
          ok: false,
          error: `${opponent}'s king is already in check. Switch side to move or adjust the kings before entering Play Mode.`,
        };
      }
      return {
        ok: false,
        error:
          "This setup isn't legal yet. Adjust the pieces or switch the side to move before entering Play Mode.",
      };
    }
  }
}

/**
 * Reconstructs the authoritative `chess.js` instance for Play Mode by replaying
 * `playMoves` from `playStartFen` when available (preserving full repetition history!).
 */
export function buildChessInstance(state: BoardPositionState): Chess | null {
  const validation = validateForPlayMode(state);
  if (!validation.ok) return null;

  if (state.playStartFen && Array.isArray(state.playMoves) && state.playMoves.length > 0) {
    try {
      const replayed = new Chess(state.playStartFen);
      for (const san of state.playMoves) {
        replayed.move(san);
      }
      // Verify replay matches current board placement & turn
      const replayKey = replayed.fen().split(" ").slice(0, 2).join(" ");
      const stateKey = validation.fen.split(" ").slice(0, 2).join(" ");
      if (replayKey === stateKey) {
        return replayed;
      }
    } catch {
      // Fall back cleanly to single-FEN instance if replay metadata was inconsistent
    }
  }

  try {
    return new Chess(validation.fen);
  } catch {
    return null;
  }
}

/**
 * Returns a fresh Play Mode `BoardPositionState` synced straight from `chess.js`,
 * resetting repetition tracking cleanly to the custom position's FEN.
 */
export function syncStateForPlayMode(
  state: BoardPositionState
): { ok: true; state: BoardPositionState } | { ok: false; error: string } {
  const validation = validateForPlayMode(state);
  if (!validation.ok) return validation;

  const chess = new Chess(validation.fen);
  const canonicalFen = chess.fen();
  const parsed = fenToPositionState(canonicalFen);
  if (!parsed.ok) {
    return { ok: false, error: "Could not sync position into chess.js." };
  }

  return {
    ok: true,
    state: {
      ...parsed.state,
      position: chessInstanceToBoardMap(chess),
      lastMove: null,
      playStartFen: canonicalFen,
      playMoves: [],
      lastSan: null,
    },
  };
}

export function getRulesStatus(state: BoardPositionState): RulesStatus {
  const validation = validateForPlayMode(state);
  if (!validation.ok) {
    return {
      valid: false,
      error: validation.error,
      turn: state.turn,
      isCheck: false,
      isCheckmate: false,
      isStalemate: false,
      isInsufficientMaterial: false,
      isThreefoldRepetition: false,
      isDrawByFiftyMoves: false,
      isDraw: false,
      isGameOver: false,
      checkSquare: null,
      winner: null,
    };
  }

  const chess = buildChessInstance(state);
  if (!chess) {
    return {
      valid: false,
      error: "Could not initialize chess engine for this position.",
      turn: state.turn,
      isCheck: false,
      isCheckmate: false,
      isStalemate: false,
      isInsufficientMaterial: false,
      isThreefoldRepetition: false,
      isDrawByFiftyMoves: false,
      isDraw: false,
      isGameOver: false,
      checkSquare: null,
      winner: null,
    };
  }

  const inCheck = chess.isCheck();
  const isCheckmate = chess.isCheckmate();
  const isStalemate = chess.isStalemate();
  const isInsufficientMaterial = chess.isInsufficientMaterial();
  const isThreefoldRepetition = chess.isThreefoldRepetition();
  const isDrawByFiftyMoves = chess.isDrawByFiftyMoves();
  const isDraw =
    isStalemate || isInsufficientMaterial || isThreefoldRepetition || isDrawByFiftyMoves;
  const isGameOver = isCheckmate || isDraw;
  const turn = chess.turn();

  let checkSquare: Square | null = null;
  if (inCheck) {
    const board = chess.board();
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const cell = board[r][c];
        if (cell && cell.type === "k" && cell.color === turn) {
          checkSquare = cell.square as Square;
          break;
        }
      }
      if (checkSquare) break;
    }
  }

  return {
    valid: true,
    turn,
    isCheck: inCheck,
    isCheckmate,
    isStalemate,
    isInsufficientMaterial,
    isThreefoldRepetition,
    isDrawByFiftyMoves,
    isDraw,
    isGameOver,
    checkSquare,
    winner: isCheckmate ? (turn === "w" ? "b" : "w") : null,
  };
}

export interface LegalTarget {
  to: Square;
  isCapture: boolean;
  isPromotion: boolean;
  isCastle: boolean;
}

export function getLegalTargetsFromSquare(
  state: BoardPositionState,
  from: Square
): LegalTarget[] {
  const chess = buildChessInstance(state);
  if (!chess) return [];

  const moves = chess.moves({ square: from as ChessJsSquare, verbose: true });
  const seen = new Set<Square>();
  const targets: LegalTarget[] = [];

  for (const move of moves) {
    const to = move.to as Square;
    if (seen.has(to)) continue;
    seen.add(to);
    targets.push({
      to,
      isCapture: move.captured !== undefined || move.isEnPassant(),
      isPromotion: move.promotion !== undefined,
      isCastle: move.isKingsideCastle() || move.isQueensideCastle(),
    });
  }

  return targets;
}

/**
 * Generates a friendly, educational explanation for why a rejected move in Play Mode is illegal.
 */
function explainIllegalMove(chess: Chess, from: Square, to: Square): string {
  const piece = chess.get(from as ChessJsSquare);
  if (!piece) return "Illegal move.";

  const side = chess.turn();
  const opponent: Color = side === "w" ? "b" : "w";

  if (piece.color !== side) {
    return `It is ${side === "w" ? "White" : "Black"}'s turn to move.`;
  }

  // King trying to step into an attacked square (adjacent move)
  if (piece.type === "k") {
    const df = Math.abs(to.charCodeAt(0) - from.charCodeAt(0));
    const dr = Math.abs(Number(to[1]) - Number(from[1]));
    const targetPiece = chess.get(to as ChessJsSquare);
    if (df <= 1 && dr <= 1 && (!targetPiece || targetPiece.color !== side)) {
      if (chess.isAttacked(to as ChessJsSquare, opponent)) {
        return "Illegal move — your king cannot move into check.";
      }
    }
    if (dr === 0 && df === 2) {
      if (chess.isCheck()) {
        return "Cannot castle while in check.";
      }
      return "Castling is not legal here (path blocked, attacked, or already moved).";
    }
  }

  // Check if moving this piece would expose our own king (pin / leaving king in check!)
  const targetPiece = chess.get(to as ChessJsSquare);
  if (!targetPiece || targetPiece.color !== side) {
    try {
      const testBoard = new Chess(chess.fen(), { skipValidation: true });
      testBoard.remove(from as ChessJsSquare);
      testBoard.put(piece, to as ChessJsSquare);

      let ownKingSq: ChessJsSquare | null = null;
      const grid = testBoard.board();
      for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          const cell = grid[r][c];
          if (cell && cell.type === "k" && cell.color === side) {
            ownKingSq = cell.square;
            break;
          }
        }
        if (ownKingSq) break;
      }

      if (ownKingSq && testBoard.isAttacked(ownKingSq, opponent)) {
        // Also verify the move itself isn't totally unrelated (only label as pinned if not already in check)
        if (chess.isCheck()) {
          return "Your king is in check — block, capture, or move the king.";
        }
        // Check pseudo-legality roughly via piece geometry so moving a knight orthogonally doesn't say "pinned"
        const df = Math.abs(to.charCodeAt(0) - from.charCodeAt(0));
        const dr = Math.abs(Number(to[1]) - Number(from[1]));
        const isKnightMove =
          piece.type === "n" && ((df === 2 && dr === 1) || (df === 1 && dr === 2));
        const isSlidingLike =
          (piece.type === "r" && (df === 0 || dr === 0)) ||
          (piece.type === "b" && df === dr) ||
          (piece.type === "q" && (df === 0 || dr === 0 || df === dr)) ||
          (piece.type === "p" && df <= 1 && dr >= 1 && dr <= 2);
        if (isKnightMove || isSlidingLike) {
          return "Pinned piece — moving it would leave your king in check.";
        }
      }
    } catch {
      // ignore geometry check error and use default message below
    }
  }

  if (chess.isCheck()) {
    return "Your king is in check — block, capture, or move the king.";
  }

  return "Illegal move for that piece.";
}

export function tryLegalMove(
  state: BoardPositionState,
  from: Square,
  to: Square,
  promotion?: Exclude<PieceType, "p" | "k">
):
  | { ok: true; nextState: BoardPositionState; san: string }
  | { ok: false; needsPromotion?: boolean; reason?: string } {
  const chess = buildChessInstance(state);
  if (!chess) {
    const validation = validateForPlayMode(state);
    return {
      ok: false,
      reason: validation.ok ? "Invalid game state." : validation.error,
    };
  }

  const verboseMoves = chess.moves({ square: from as ChessJsSquare, verbose: true });
  const matching = verboseMoves.filter((m) => m.to === to);

  if (matching.length === 0) {
    return {
      ok: false,
      reason: explainIllegalMove(chess, from, to),
    };
  }

  const isPromotion = matching.some((m) => m.promotion !== undefined);
  if (isPromotion && !promotion) {
    return { ok: false, needsPromotion: true };
  }

  const baseFen =
    state.playStartFen && Array.isArray(state.playMoves)
      ? state.playStartFen
      : chess.fen();
  const prevMoves =
    state.playStartFen && Array.isArray(state.playMoves) ? state.playMoves : [];

  const executed = chess.move({
    from: from as ChessJsSquare,
    to: to as ChessJsSquare,
    promotion: isPromotion ? (promotion ?? "q") : undefined,
  });

  if (!executed) {
    return {
      ok: false,
      reason: explainIllegalMove(chess, from, to),
    };
  }

  const parsed = fenToPositionState(chess.fen());
  if (!parsed.ok) return { ok: false, reason: "Failed to read updated board state." };

  return {
    ok: true,
    san: executed.san,
    nextState: {
      ...parsed.state,
      position: chessInstanceToBoardMap(chess),
      lastMove: { from, to },
      playStartFen: baseFen,
      playMoves: [...prevMoves, executed.san],
      lastSan: executed.san,
    },
  };
}

export function toggleArrow(
  arrows: BoardArrow[],
  from: Square,
  to: Square,
  color: AnnotationColor
): BoardArrow[] {
  if (from === to) return arrows;
  const id = makeArrowId(from, to);
  const existing = arrows.find((a) => a.id === id);
  if (!existing) {
    return [...arrows, { id, from, to, color }];
  }
  if (existing.color === color) {
    return arrows.filter((a) => a.id !== id);
  }
  return arrows.map((a) => (a.id === id ? { ...a, color } : a));
}

export const TEACHING_PRESETS: readonly TeachingPreset[] = [
  {
    id: "start",
    label: "Opening Position",
    subtitle: "Fresh 32-piece starting setup",
    fen: START_FEN,
    recommendedMode: "play",
  },
  {
    id: "knight-fork",
    label: "Knight Fork",
    subtitle: "Spot how White attacks king & rook",
    fen: "r3k3/8/8/3N4/8/8/6PP/6K1 w - - 0 1",
    arrows: [{ id: "d5-c7", from: "d5", to: "c7", color: "emerald" }],
    highlights: [
      { square: "e8", color: "rose" },
      { square: "a8", color: "amber" },
    ],
    recommendedMode: "play",
  },
  {
    id: "pin-lesson",
    label: "Absolute Pin",
    subtitle: "Why the knight cannot move off f6",
    fen: "4k3/8/5n2/6B1/8/8/8/4K2R w - - 0 1",
    arrows: [{ id: "g5-f6", from: "g5", to: "f6", color: "amber" }],
    highlights: [{ square: "f6", color: "amber" }],
    recommendedMode: "play",
  },
  {
    id: "back-rank",
    label: "Back-Rank Mate",
    subtitle: "White to move — mate in one",
    fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
    recommendedMode: "play",
  },
  {
    id: "kq-endgame",
    label: "King & Queen Mate",
    subtitle: "Practice boxing the lone king in",
    fen: "4k3/8/8/8/8/3Q4/8/4K3 w - - 0 1",
    recommendedMode: "play",
  },
  {
    id: "sicilian",
    label: "Sicilian Setup",
    subtitle: "1. e4 c5 — asymmetrical center fight",
    fen: "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2",
    arrows: [{ id: "c5-d4", from: "c5", to: "d4", color: "sky" }],
    recommendedMode: "play",
  },
];
