"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Layers, Sparkles, Users } from "lucide-react";
import { ChessPiece } from "@/components/ChessPiece";
import { sanitizeRoomId, saveStoredDisplayName } from "@/lib/room";
import type { PieceCode } from "@/lib/types";

const PREVIEW_BOARD: (PieceCode | null)[][] = [
  [null, null, null, null, "bK", null, null, null],
  [null, null, null, null, null, "bP", "bP", null],
  [null, null, "bN", null, null, null, null, null],
  [null, null, null, "wN", null, null, null, null],
  [null, null, "wB", null, "wP", null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, "wP", "wP", "wP"],
  [null, null, null, "wR", null, null, "wK", null],
];

export default function HomePage() {
  const router = useRouter();
  const [roomInput, setRoomInput] = useState("niharika");
  const [nameInput, setNameInput] = useState("");

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim()) {
      saveStoredDisplayName(nameInput);
    }
    const slug = sanitizeRoomId(roomInput);
    router.push(`/room/${encodeURIComponent(slug)}`);
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-between px-5 py-8 sm:px-8 sm:py-12">
      {/* Top minimal wordmark */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/30 bg-[#151f26]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path
                d="M16.5 19.5H7.5V17.4C7.5 16.4 8.5 15.1 9.9 14.1L11.2 13.2C11.4 13 11.3 12.6 11 12.6H9.1C8.3 12.6 7.5 12.1 7.2 11.4C7 11 7.1 10.5 7.5 10.2L9.2 8.9C9.5 8.7 9.6 8.3 9.4 7.9L9.1 7.1C9 6.8 9.2 6.6 9.5 6.7L11 7.1C11.2 7.2 11.5 7.1 11.8 7C12.5 6.5 13.6 6.3 14.6 6.6C16.6 7.2 18 9.2 18 11.5V15.4C18 16 17.7 16.6 17.2 17L16.5 17.5V19.5Z"
                fill="#f2efe9"
              />
              <circle cx="11.3" cy="9.4" r="0.8" fill="#151f26" />
              <path d="M6.5 21H17.5" stroke="#34d399" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
          <span className="font-mono text-sm font-semibold tracking-tight text-[#f2efe9] sm:text-base">
            niharika_ke_liye_chess
          </span>
        </div>

        <span className="rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-1 text-[11px] font-medium text-emerald-200">
          Teaching Sandbox
        </span>
      </header>

      {/* Main Split Hero */}
      <section className="my-10 grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#e8cfa0]/90">
            Play Mode · Setup Mode · Live Sync
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-[1.15] tracking-tight text-[#f2efe9] sm:text-5xl">
            Learn chess together,{" "}
            <span className="text-emerald-300">one square at a time.</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400 sm:text-[15px]">
            A calm, real-time collaborative chessboard enforcing full legal chess
            rules in Play Mode — plus a free Setup Mode whenever you want to
            arrange puzzles, draw teaching arrows, or practice endgames together.
          </p>

          {/* Join / Create Room Form */}
          <form
            onSubmit={handleJoin}
            className="mt-7 max-w-md rounded-2xl border border-white/[0.1] bg-[#151c24]/95 p-4 shadow-2xl shadow-black/40"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="room-input"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
                >
                  Room code
                </label>
                <input
                  id="room-input"
                  type="text"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="niharika"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1217] px-3 py-2.5 font-mono text-sm text-[#e8cfa0] placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="name-input"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
                >
                  Your name <span className="normal-case text-slate-600">(optional)</span>
                </label>
                <input
                  id="name-input"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Sarthak / Niharika"
                  maxLength={24}
                  className="w-full rounded-xl border border-white/10 bg-[#0d1217] px-3 py-2.5 text-sm text-[#f2efe9] placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-[#0c1317] transition hover:bg-emerald-300 active:scale-[0.99]"
            >
              <span>Enter Shared Board</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                Link:{" "}
                <code className="font-mono text-slate-300">
                  /room/{sanitizeRoomId(roomInput)}
                </code>
              </span>
              <button
                type="button"
                onClick={() => {
                  setRoomInput("niharika");
                  router.push("/room/niharika");
                }}
                className="font-medium text-emerald-300 hover:text-emerald-200"
              >
                Open /room/niharika
              </button>
            </div>
          </form>

          {/* Calm feature pills */}
          <div className="mt-6 flex flex-wrap gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300">
              <Users className="h-3.5 w-3.5 text-emerald-300" />
              <span>Real-time multiplayer sync</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-[#e8cfa0]" />
              <span>Play Mode &amp; Setup Mode</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300">
              <Layers className="h-3.5 w-3.5 text-sky-300" />
              <span>Arrows, highlights &amp; FEN</span>
            </div>
          </div>
        </div>

        {/* Decorative Live-style Miniature Board Preview */}
        <div className="relative mx-auto w-full max-w-[390px]">
          <div
            aria-hidden="true"
            className="absolute -inset-4 -z-10 rounded-[2rem] bg-emerald-400/[0.06] blur-2xl"
          />
          <div className="rounded-2xl border border-emerald-400/20 bg-[#171f27] p-3 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.75)]">
            <div className="relative grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-lg">
              {PREVIEW_BOARD.flatMap((row, rIdx) =>
                row.map((piece, cIdx) => {
                  const isLight = (rIdx + cIdx) % 2 === 0;
                  const isHighlight = rIdx === 3 && cIdx === 3;
                  const isTarget = rIdx === 1 && cIdx === 2;
                  return (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      className="relative flex items-center justify-center"
                      style={{
                        backgroundColor: isLight ? "#e6eadf" : "#5b826f",
                      }}
                    >
                      {isHighlight && (
                        <div className="absolute inset-0 bg-emerald-400/35 ring-2 ring-inset ring-emerald-300/70" />
                      )}
                      {isTarget && (
                        <div className="absolute inset-0 bg-amber-400/35 ring-2 ring-inset ring-amber-300/80" />
                      )}
                      {piece && (
                        <div className="relative z-10 h-[84%] w-[84%]">
                          <ChessPiece piece={piece} />
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* Subtle teaching arrow showing knight jump */}
              <svg
                viewBox="0 0 800 800"
                className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                aria-hidden="true"
              >
                <g opacity="0.88">
                  <path
                    d="M 350 328 L 350 150 L 284 150"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polygon points="258,150 292,135 292,165" fill="#34d399" />
                </g>
                <g opacity="0.8">
                  <line
                    x1="270"
                    y1="430"
                    x2="516"
                    y2="184"
                    stroke="#f59e0b"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <polygon points="535,165 501,176 524,199" fill="#f59e0b" />
                </g>
              </svg>
            </div>

            <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Two cursors synced in real time
              </span>
              <span className="font-mono text-[10px] text-emerald-300">Play Mode</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-5 text-xs text-slate-500">
        <span className="font-mono">niharika_ke_liye_chess</span>
        <span>Built for relaxed chess lessons, tactics &amp; shared puzzles.</span>
      </footer>
    </main>
  );
}
