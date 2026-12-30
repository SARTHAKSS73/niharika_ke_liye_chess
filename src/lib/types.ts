export type Color = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type PieceCode =
  | "wK"
  | "wQ"
  | "wR"
  | "wB"
  | "wN"
  | "wP"
  | "bK"
  | "bQ"
  | "bR"
  | "bB"
  | "bN"
  | "bP";

export type FileChar = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h";
export type RankChar = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8";
export type Square = `${FileChar}${RankChar}`;

export type BoardMap = Partial<Record<Square, PieceCode>>;

export type BoardMode = "play" | "setup";
export type InteractionTool = "move" | "arrow" | "highlight" | "erase";
export type AnnotationColor = "emerald" | "amber" | "rose" | "sky";
export type BoardTheme = "emerald" | "walnut" | "slate";

export interface MoveSquares {
  from: Square;
  to: Square;
}

export interface BoardArrow {
  id: string;
  from: Square;
  to: Square;
  color: AnnotationColor;
}

export interface BoardHighlight {
  square: Square;
  color: AnnotationColor;
}

export interface BoardPositionState {
  position: BoardMap;
  turn: Color;
  castling: string;
  enPassant: string;
  halfMove: number;
  fullMove: number;
  lastMove: MoveSquares | null;
  /** Canonical base FEN from which `playMoves` replay in Play Mode (enables threefold repetition). */
  playStartFen?: string;
  /** Sequential SAN moves played from `playStartFen` while in Play Mode. */
  playMoves?: string[];
  /** Last SAN move executed (if any). */
  lastSan?: string | null;
}

export interface RoomSnapshot {
  version: number;
  updatedAt: number;
  updatedBy: string;
  mode: BoardMode;
  history: BoardPositionState[];
  historyIndex: number;
  arrows: BoardArrow[];
  highlights: BoardHighlight[];
}

export interface PeerInfo {
  clientId: string;
  name: string;
  accent: string;
  joinedAt: number;
}

export interface RemoteCursor {
  clientId: string;
  name: string;
  accent: string;
  square: Square | null;
  x: number;
  y: number;
  active: boolean;
  updatedAt: number;
}

export type SyncTransport = "supabase" | "local";
export type SyncConnectionStatus =
  | "connecting"
  | "connected"
  | "local"
  | "error";

export type SyncMessage =
  | { type: "request_state"; senderId: string; sentAt: number }
  | { type: "state_update"; senderId: string; snapshot: RoomSnapshot }
  | {
      type: "play_move";
      senderId: string;
      baseVersion: number;
      version: number;
      updatedAt: number;
      from: Square;
      to: Square;
      promotion?: Exclude<PieceType, "p" | "k">;
    }
  | {
      type: "position_fen";
      senderId: string;
      baseVersion: number;
      version: number;
      updatedAt: number;
      fen: string;
      mode: BoardMode;
      lastMove: MoveSquares | null;
      arrows?: BoardArrow[];
      highlights?: BoardHighlight[];
    }
  | {
      type: "annotations_update";
      senderId: string;
      baseVersion: number;
      version: number;
      updatedAt: number;
      arrows: BoardArrow[];
      highlights: BoardHighlight[];
    }
  | {
      type: "history_step";
      senderId: string;
      baseVersion: number;
      version: number;
      updatedAt: number;
      historyIndex: number;
    }
  | {
      type: "mode_change";
      senderId: string;
      baseVersion: number;
      version: number;
      updatedAt: number;
      mode: BoardMode;
    }
  | {
      type: "cursor";
      senderId: string;
      name: string;
      accent: string;
      square: Square | null;
      x: number;
      y: number;
      active: boolean;
    }
  | { type: "presence_ping"; senderId: string; peer: PeerInfo }
  | { type: "presence_leave"; senderId: string };

export interface TeachingPreset {
  id: string;
  label: string;
  subtitle: string;
  fen: string;
  arrows?: BoardArrow[];
  highlights?: BoardHighlight[];
  recommendedMode?: BoardMode;
}

export interface RulesStatus {
  valid: boolean;
  error?: string;
  turn: Color;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isInsufficientMaterial: boolean;
  isThreefoldRepetition: boolean;
  isDrawByFiftyMoves: boolean;
  isDraw: boolean;
  isGameOver: boolean;
  checkSquare: Square | null;
  winner: Color | null;
}
