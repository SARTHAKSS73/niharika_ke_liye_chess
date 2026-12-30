const PEER_ACCENTS = [
  "#34d399", // emerald
  "#f59e0b", // amber
  "#38bdf8", // sky
  "#fb7185", // rose
  "#a78bfa", // violet
] as const;

export function sanitizeRoomId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "niharika";
}

export function generateClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `peer-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

export function pickPeerAccent(clientId: string): string {
  let hash = 0;
  for (let i = 0; i < clientId.length; i += 1) {
    hash = (hash * 31 + clientId.charCodeAt(i)) >>> 0;
  }
  return PEER_ACCENTS[hash % PEER_ACCENTS.length];
}

export function sanitizeDisplayName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, " ").slice(0, 24);
  return trimmed || "Player";
}

export function getShareUrl(roomId: string): string {
  if (typeof window === "undefined") return `/room/${roomId}`;
  return `${window.location.origin}/room/${encodeURIComponent(roomId)}`;
}

const NAME_STORAGE_KEY = "nklc:displayName";

export function loadStoredDisplayName(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(NAME_STORAGE_KEY);
    return val && val.trim() ? sanitizeDisplayName(val) : null;
  } catch {
    return null;
  }
}

export function saveStoredDisplayName(name: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NAME_STORAGE_KEY, sanitizeDisplayName(name));
  } catch {
    // ignore storage quota errors
  }
}

export function roomStorageKey(roomId: string): string {
  return `nklc:room:${roomId}`;
}
