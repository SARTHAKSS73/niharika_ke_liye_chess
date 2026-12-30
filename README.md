# niharika_ke_liye_chess

A warm, minimalist, real-time collaborative sandbox chessboard built for teaching chess together.  
There are no rigid turn-based walls by default — both users share full control of the board to set up positions, drag spare pieces, draw colored arrows, highlight squares, and optionally toggle on legal rules via `chess.js`.

## Features

- **Real-Time Multiplayer Sandbox**: Share any room URL (e.g. `/room/niharika`) so both users see moves, spare pieces, arrows, highlights, board resets, and undo/redo immediately.
  - Uses **Supabase Realtime Broadcast & Presence** for cross-device sync (**zero SQL tables or migrations required**).
  - Automatically falls back to **`BroadcastChannel` + `localStorage`** when Supabase env vars aren't set yet, so multi-tab local testing works instantly out of the box.
- **Free-Style Board Setup**:
  - Drag and drop pieces freely anywhere (mouse and touch supported).
  - **Spare Pieces Palette** next to the board — drag pieces onto the board or tap a piece to stamp it onto multiple squares.
  - Drag any piece **off the board** to delete it (or use the **Eraser** tool).
  - **Start Pos**, **Clear Board**, and local **Flip Board** controls.
- **Teaching Tools**:
  - Right-drag (or use **Arrow** mode) to draw colored arrows (including curved L-shaped knight arrows!).
  - Right-click (or use **Mark** mode) to highlight squares.
  - Color modifiers on desktop: `Shift` = Rose, `Alt` = Sky, `Ctrl/Cmd` = Amber (default = selected swatch).
  - **Clear Arrows / Clear Marks** button.
- **Play Mode (default) & Setup Mode**:
  - **Play Mode** uses `chess.js` as the single source of truth to strictly enforce all standard chess rules: piece movement, checks, pins, king safety, castling (kingside & queenside), en passant, and pawn promotion (`Q`, `R`, `B`, `N`).
  - Highlights checked kings in bright red, displays legal move dots and capture rings while clicking or dragging, snaps illegal moves back with an explanatory toast (e.g. pinned piece, moving into check, wrong turn), and detects **Checkmate**, **Stalemate**, **Insufficient Material**, **Threefold Repetition**, and the **Fifty-Move Rule**.
  - **Setup Mode** unlocks free drag-and-drop to arrange, add, or delete any piece, set **White to move / Black to move**, and sync custom positions straight into `chess.js` via FEN when switching back to Play Mode.
  - **Side to move** selector (`White` / `Black`).
  - **Undo / Redo** (`Ctrl/Cmd + Z` and `Ctrl/Cmd + Shift + Z`), synced to both screens.
  - **FEN Import / Export** + built-in starter teaching positions (Knight Fork, Absolute Pin, Back-Rank Mate, King & Queen Mate, Sicilian Setup).
- **Board Themes**: Emerald (default), Walnut Wood, and Slate.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` (or jump straight to `http://localhost:3000/room/niharika`).

## Enabling Cross-Device Real-Time Sync (Supabase + Vercel)

No database tables, schemas, or RLS policies are required. This app uses **Supabase Realtime Broadcast & Presence** directly.

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **Project Settings → API** and copy:
   - **Project URL**
   - **anon / public key**
3. For local dev, copy `.env.example` to `.env.local` and fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```

4. When deploying to **Vercel**:
   - Import this repository on Vercel (Next.js preset is detected automatically).
   - Under **Settings → Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Deploy! The header status badge will turn green and read **Live**.

## Scripts

- `npm run dev` — Start local development server
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run lint` — Run ESLint
- `npm run build` — Build production bundle for Vercel
- `npm start` — Run built production server
