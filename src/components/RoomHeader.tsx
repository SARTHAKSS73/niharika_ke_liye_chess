"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Info,
  Pencil,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { getShareUrl, sanitizeDisplayName } from "@/lib/room";
import type { PeerInfo, SyncConnectionStatus, SyncTransport } from "@/lib/types";

interface RoomHeaderProps {
  roomId: string;
  displayName: string;
  myAccent: string;
  onChangeName: (name: string) => void;
  transport: SyncTransport;
  status: SyncConnectionStatus;
  errorDetail?: string | null;
  peers: PeerInfo[];
}

export const RoomHeader = memo(function RoomHeader({
  roomId,
  displayName,
  myAccent,
  onChangeName,
  transport,
  status,
  errorDetail,
  peers,
}: RoomHeaderProps) {
  const [copied, setCopied] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(displayName);
  const [showSyncInfo, setShowSyncInfo] = useState(false);
  const infoRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingName) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingName]);

  useEffect(() => {
    if (!showSyncInfo) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(event.target as Node)) {
        setShowSyncInfo(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [showSyncInfo]);

  const handleCopy = async () => {
    const url = getShareUrl(roomId);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const commitName = () => {
    const cleaned = sanitizeDisplayName(draftName);
    onChangeName(cleaned);
    setDraftName(cleaned);
    setEditingName(false);
  };

  const totalConnected = peers.length + 1;

  const statusConfig =
    status === "connected"
      ? {
          label: "Live",
          dotClass: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]",
          pillClass: "border-emerald-400/25 bg-emerald-400/10 text-emerald-200",
          icon: <Wifi className="w-3.5 h-3.5 text-emerald-300" />,
        }
      : status === "local"
        ? {
            label: "Local Sync",
            dotClass: "bg-amber-400",
            pillClass: "border-amber-300/25 bg-amber-300/10 text-amber-100",
            icon: <Wifi className="w-3.5 h-3.5 text-amber-200" />,
          }
        : status === "error"
          ? {
              label: "Sync Error",
              dotClass: "bg-rose-400",
              pillClass: "border-rose-400/30 bg-rose-400/10 text-rose-200",
              icon: <WifiOff className="w-3.5 h-3.5 text-rose-300" />,
            }
          : {
              label: "Connecting",
              dotClass: "bg-sky-400 animate-pulse",
              pillClass: "border-sky-400/25 bg-sky-400/10 text-sky-200",
              icon: <Wifi className="w-3.5 h-3.5 text-sky-300" />,
            };

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0e1318]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="group flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/25 bg-[#162028] transition-colors group-hover:border-emerald-400/50">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M16.5 19.5H7.5V17.4C7.5 16.4 8.5 15.1 9.9 14.1L11.2 13.2C11.4 13 11.3 12.6 11 12.6H9.1C8.3 12.6 7.5 12.1 7.2 11.4C7 11 7.1 10.5 7.5 10.2L9.2 8.9C9.5 8.7 9.6 8.3 9.4 7.9L9.1 7.1C9 6.8 9.2 6.6 9.5 6.7L11 7.1C11.2 7.2 11.5 7.1 11.8 7C12.5 6.5 13.6 6.3 14.6 6.6C16.6 7.2 18 9.2 18 11.5V15.4C18 16 17.7 16.6 17.2 17L16.5 17.5V19.5Z"
                  fill="#f2efe9"
                />
                <circle cx="11.3" cy="9.4" r="0.8" fill="#162028" />
                <path d="M6.5 21H17.5" stroke="#34d399" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="block truncate font-mono text-sm font-semibold tracking-tight text-[#f2efe9] sm:text-[15px]">
                niharika_ke_liye_chess
              </span>
            </div>
          </Link>

          <span className="hidden h-4 w-px bg-white/10 sm:block" aria-hidden="true" />

          {/* Room invite pill */}
          <button
            type="button"
            onClick={handleCopy}
            title="Copy shareable room link"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#161e26] px-2.5 py-1 text-xs text-slate-300 transition hover:border-emerald-400/35 hover:bg-[#1b2630] hover:text-white active:scale-[0.98]"
          >
            <span className="text-slate-500">room/</span>
            <span className="max-w-[120px] truncate font-mono font-medium text-[#e8cfa0] sm:max-w-[180px]">
              {roomId}
            </span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>
          {copied && (
            <span className="hidden text-xs font-medium text-emerald-300 sm:inline">
              Link copied!
            </span>
          )}
        </div>

        {/* Right controls: Name, Presence, Sync Status */}
        <div className="flex items-center gap-2">
          {/* Display Name Editor */}
          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitName();
              }}
              className="flex items-center gap-1 rounded-full border border-emerald-400/40 bg-[#161e26] px-2 py-0.5"
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: myAccent }}
              />
              <input
                ref={inputRef}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                maxLength={24}
                placeholder="Your name"
                className="w-24 bg-transparent text-xs text-[#f2efe9] outline-none sm:w-28"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftName(displayName);
                setEditingName(true);
              }}
              title="Click to edit your display name"
              className="group inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#161e26] px-2.5 py-1 text-xs text-slate-200 transition hover:border-white/25 hover:bg-[#1b242e]"
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: myAccent }}
              />
              <span className="max-w-[96px] truncate font-medium">{displayName}</span>
              <Pencil className="h-3 w-3 text-slate-500 transition group-hover:text-slate-300" />
            </button>
          )}

          {/* Connected Users */}
          <div
            className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-[#161e26] px-2.5 py-1 text-xs text-slate-300 sm:inline-flex"
            title={
              peers.length === 0
                ? "Share the room link to invite your friend"
                : `In room: ${displayName}, ${peers.map((p) => p.name).join(", ")}`
            }
          >
            <Users className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-mono text-[11px]">{totalConnected}</span>
            {peers.length > 0 && (
              <div className="flex -space-x-1 pl-0.5">
                {peers.slice(0, 3).map((peer) => (
                  <span
                    key={peer.clientId}
                    title={peer.name}
                    className="h-2.5 w-2.5 rounded-full ring-2 ring-[#161e26]"
                    style={{ backgroundColor: peer.accent }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Sync Status Popover */}
          <div className="relative" ref={infoRef}>
            <button
              type="button"
              onClick={() => setShowSyncInfo((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:brightness-110 ${statusConfig.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusConfig.dotClass}`} />
              <span>{statusConfig.label}</span>
              <Info className="h-3 w-3 opacity-70" />
            </button>

            {showSyncInfo && (
              <div className="animate-subtle-pop absolute right-0 top-full mt-2 w-72 rounded-xl border border-white/15 bg-[#161d25] p-3.5 shadow-2xl shadow-black/50 sm:w-80">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#f2efe9]">
                    {statusConfig.icon}
                    <span>
                      {transport === "supabase"
                        ? "Supabase Realtime Active"
                        : "Local Tab Sync Active"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSyncInfo(false)}
                    className="rounded p-0.5 text-slate-400 hover:bg-white/5 hover:text-white"
                    aria-label="Close sync info"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {transport === "supabase" ? (
                  <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                    <p>
                      {status === "error"
                        ? "Could not connect to Supabase Realtime."
                        : `Connected to room/${roomId} — ${totalConnected} online. Moves, arrows, highlights, and undo/redo sync across devices.`}
                    </p>
                    {errorDetail && (
                      <p className="rounded-lg border border-rose-400/25 bg-rose-950/50 px-2 py-1 font-mono text-[10px] text-rose-200">
                        {errorDetail}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
                    <p className="text-amber-100">
                      Phone and laptop will <strong>not</strong> sync yet —
                      this deployment is running in local tab-only mode.
                    </p>
                    <p className="text-slate-400">
                      Add these two env vars in <strong>Vercel → Project Settings → Environment Variables</strong> and click <strong>Redeploy</strong>:
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#0d1217] p-2 font-mono text-[10px] text-emerald-300">
{`NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...`}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
});
