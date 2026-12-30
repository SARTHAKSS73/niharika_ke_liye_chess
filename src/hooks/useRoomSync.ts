"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { normalizeRoomSnapshot } from "@/lib/chess";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
  type SupabasePublicConfig,
} from "@/lib/supabase";
import {
  generateClientId,
  pickPeerAccent,
  roomStorageKey,
  sanitizeDisplayName,
} from "@/lib/room";
import type {
  PeerInfo,
  RemoteCursor,
  RoomSnapshot,
  Square,
  SyncConnectionStatus,
  SyncMessage,
  SyncTransport,
} from "@/lib/types";

interface UseRoomSyncOptions {
  roomId: string;
  displayName: string;
  supabaseConfig?: SupabasePublicConfig | null;
  snapshotRef: React.MutableRefObject<RoomSnapshot>;
  onRemoteSnapshot: (incoming: RoomSnapshot) => void;
}

interface UseRoomSyncResult {
  clientId: string;
  accent: string;
  transport: SyncTransport;
  status: SyncConnectionStatus;
  errorDetail: string | null;
  peers: PeerInfo[];
  remoteCursors: RemoteCursor[];
  publishSnapshot: (snapshot: RoomSnapshot) => void;
  publishCursor: (payload: {
    square: Square | null;
    x: number;
    y: number;
    active: boolean;
  }) => void;
}

const CURSOR_THROTTLE_MS = 45;
const CURSOR_TTL_MS = 3500;
const LOCAL_PRESENCE_INTERVAL_MS = 4000;
const LOCAL_PEER_TTL_MS = 11000;

export function saveLocalRoomSnapshot(roomId: string, snapshot: RoomSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(roomStorageKey(roomId), JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalRoomSnapshot(roomId: string): RoomSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(roomStorageKey(roomId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoomSnapshot;
    if (
      parsed &&
      typeof parsed.version === "number" &&
      Array.isArray(parsed.history) &&
      parsed.history.length > 0 &&
      Array.isArray(parsed.arrows) &&
      Array.isArray(parsed.highlights)
    ) {
      return normalizeRoomSnapshot(parsed);
    }
    return null;
  } catch {
    return null;
  }
}

export function useRoomSync({
  roomId,
  displayName,
  supabaseConfig,
  snapshotRef,
  onRemoteSnapshot,
}: UseRoomSyncOptions): UseRoomSyncResult {
  const [identity] = useState(() => {
    const id = generateClientId();
    return { clientId: id, accent: pickPeerAccent(id) };
  });

  const supabaseUrl = supabaseConfig?.url ?? "";
  const supabaseKey = supabaseConfig?.key ?? "";
  const supabaseConfigured = isSupabaseConfigured(
    supabaseConfig === undefined ? undefined : supabaseConfig
  );
  const [transport] = useState<SyncTransport>(
    supabaseConfigured ? "supabase" : "local"
  );
  const [status, setStatus] = useState<SyncConnectionStatus>(
    supabaseConfigured ? "connecting" : "local"
  );
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [remoteCursorsMap, setRemoteCursorsMap] = useState<
    Record<string, RemoteCursor>
  >({});

  const channelRef = useRef<RealtimeChannel | null>(null);
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const isSubscribedRef = useRef<boolean>(false);
  const onRemoteSnapshotRef = useRef(onRemoteSnapshot);
  const displayNameRef = useRef(displayName);
  const joinedAtRef = useRef<number>(0);
  const lastCursorSentRef = useRef<number>(0);
  const localPeersRef = useRef<Record<string, { peer: PeerInfo; lastSeen: number }>>({});

  useEffect(() => {
    onRemoteSnapshotRef.current = onRemoteSnapshot;
  }, [onRemoteSnapshot]);

  useEffect(() => {
    displayNameRef.current = sanitizeDisplayName(displayName);
    const channel = channelRef.current;
    if (channel && transport === "supabase" && isSubscribedRef.current) {
      void channel
        .track({
          clientId: identity.clientId,
          name: displayNameRef.current,
          accent: identity.accent,
          joinedAt: joinedAtRef.current || Date.now(),
        })
        .catch(() => {
          // ignore transient track error during reconnect
        });
    }
    if (broadcastRef.current && transport === "local") {
      const msg: SyncMessage = {
        type: "presence_ping",
        senderId: identity.clientId,
        peer: {
          clientId: identity.clientId,
          name: displayNameRef.current,
          accent: identity.accent,
          joinedAt: joinedAtRef.current || Date.now(),
        },
      };
      broadcastRef.current.postMessage(msg);
    }
  }, [displayName, identity.accent, identity.clientId, transport]);

  const sendRaw = useCallback(
    (message: SyncMessage) => {
      if (transport === "supabase") {
        const channel = channelRef.current;
        if (!channel) return;
        void channel
          .send({
            type: "broadcast",
            event: "sync",
            payload: message,
          })
          .catch(() => {
            // ignore send errors while reconnecting
          });
      } else {
        broadcastRef.current?.postMessage(message);
      }
    },
    [transport]
  );

  const handleIncomingMessage = useCallback(
    (message: SyncMessage) => {
      if (!message || message.senderId === identity.clientId) return;

      if (message.type === "request_state") {
        const current = snapshotRef.current;
        if (current.version > 0) {
          sendRaw({
            type: "state_update",
            senderId: identity.clientId,
            snapshot: current,
          });
        }
        return;
      }

      if (message.type === "state_update") {
        onRemoteSnapshotRef.current(normalizeRoomSnapshot(message.snapshot));
        return;
      }

      if (message.type === "cursor") {
        setRemoteCursorsMap((prev) => {
          if (!message.active) {
            if (!prev[message.senderId]) return prev;
            const next = { ...prev };
            delete next[message.senderId];
            return next;
          }
          return {
            ...prev,
            [message.senderId]: {
              clientId: message.senderId,
              name: message.name,
              accent: message.accent,
              square: message.square,
              x: message.x,
              y: message.y,
              active: true,
              updatedAt: Date.now(),
            },
          };
        });
        return;
      }

      if (message.type === "presence_ping") {
        localPeersRef.current[message.senderId] = {
          peer: message.peer,
          lastSeen: Date.now(),
        };
        const activeList = Object.values(localPeersRef.current).map((x) => x.peer);
        setPeers(activeList);
        return;
      }

      if (message.type === "presence_leave") {
        delete localPeersRef.current[message.senderId];
        const activeList = Object.values(localPeersRef.current).map((x) => x.peer);
        setPeers(activeList);
        setRemoteCursorsMap((prev) => {
          if (!prev[message.senderId]) return prev;
          const next = { ...prev };
          delete next[message.senderId];
          return next;
        });
      }
    },
    [identity.clientId, sendRaw, snapshotRef]
  );

  useEffect(() => {
    joinedAtRef.current = Date.now();
    const channelName = `nklc-room:${roomId}`;

    const cleanupTimer = window.setInterval(() => {
      const now = Date.now();
      setRemoteCursorsMap((prev) => {
        let changed = false;
        const next: Record<string, RemoteCursor> = {};
        for (const [id, cursor] of Object.entries(prev)) {
          if (now - cursor.updatedAt < CURSOR_TTL_MS) {
            next[id] = cursor;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      if (transport === "local") {
        let peersChanged = false;
        for (const [id, entry] of Object.entries(localPeersRef.current)) {
          if (now - entry.lastSeen > LOCAL_PEER_TTL_MS) {
            delete localPeersRef.current[id];
            peersChanged = true;
          }
        }
        if (peersChanged) {
          setPeers(Object.values(localPeersRef.current).map((x) => x.peer));
        }
      }
    }, 1000);

    if (transport === "supabase") {
      const override =
        supabaseUrl && supabaseKey ? { url: supabaseUrl, key: supabaseKey } : undefined;
      const supabase = getSupabaseBrowserClient(override);
      if (!supabase) {
        window.clearInterval(cleanupTimer);
        return;
      }

      const channel = supabase.channel(channelName, {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: identity.clientId },
        },
      });
      channelRef.current = channel;
      isSubscribedRef.current = false;

      const syncPresenceState = () => {
        const state = channel.presenceState<PeerInfo>();
        const list: PeerInfo[] = [];
        for (const [key, metas] of Object.entries(state)) {
          if (key === identity.clientId) continue;
          const latest = metas[metas.length - 1];
          if (latest) {
            list.push({
              clientId: latest.clientId || key,
              name: sanitizeDisplayName(latest.name || "Friend"),
              accent: latest.accent || pickPeerAccent(key),
              joinedAt: latest.joinedAt || Date.now(),
            });
          }
        }
        list.sort((a, b) => a.joinedAt - b.joinedAt);
        setPeers(list);
      };

      const sendRequestAndTrack = () => {
        if (!isSubscribedRef.current) return;
        void channel
          .send({
            type: "broadcast",
            event: "sync",
            payload: {
              type: "request_state",
              senderId: identity.clientId,
              sentAt: Date.now(),
            } satisfies SyncMessage,
          })
          .catch(() => {
            // ignore transient error
          });
        void channel
          .track({
            clientId: identity.clientId,
            name: displayNameRef.current,
            accent: identity.accent,
            joinedAt: joinedAtRef.current,
          })
          .catch(() => {
            // ignore transient error
          });
      };

      channel
        .on("broadcast", { event: "sync" }, ({ payload }) => {
          handleIncomingMessage(payload as SyncMessage);
        })
        .on("presence", { event: "sync" }, syncPresenceState)
        .on("presence", { event: "join" }, ({ key }) => {
          syncPresenceState();
          // Also proactively push current board state when a new friend joins
          if (key !== identity.clientId && snapshotRef.current.version > 0) {
            void channel
              .send({
                type: "broadcast",
                event: "sync",
                payload: {
                  type: "state_update",
                  senderId: identity.clientId,
                  snapshot: snapshotRef.current,
                } satisfies SyncMessage,
              })
              .catch(() => {
                // ignore transient error
              });
          }
        })
        .on("presence", { event: "leave" }, ({ key }) => {
          syncPresenceState();
          setRemoteCursorsMap((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
          });
        })
        .subscribe((state, err) => {
          if (state === "SUBSCRIBED") {
            isSubscribedRef.current = true;
            setStatus("connected");
            setErrorDetail(null);
            sendRequestAndTrack();
          } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
            isSubscribedRef.current = false;
            setStatus("error");
            setErrorDetail(
              err instanceof Error
                ? err.message
                : `Supabase Realtime status: ${state}`
            );
          } else if (state === "CLOSED") {
            isSubscribedRef.current = false;
            setStatus("connecting");
          }
        });

      // Mobile wake-up & network reconnect resync
      const handleWakeOrOnline = () => {
        if (document.visibilityState === "visible") {
          sendRequestAndTrack();
        }
      };
      document.addEventListener("visibilitychange", handleWakeOrOnline);
      window.addEventListener("online", handleWakeOrOnline);

      return () => {
        isSubscribedRef.current = false;
        window.clearInterval(cleanupTimer);
        document.removeEventListener("visibilitychange", handleWakeOrOnline);
        window.removeEventListener("online", handleWakeOrOnline);
        channelRef.current = null;
        void supabase.removeChannel(channel);
      };
    }

    // Fallback: BroadcastChannel + localStorage for local same-browser multi-tab sync
    let bc: BroadcastChannel | null = null;
    let pingTimer: number | null = null;

    if (typeof BroadcastChannel !== "undefined") {
      bc = new BroadcastChannel(channelName);
      broadcastRef.current = bc;
      bc.onmessage = (event: MessageEvent<SyncMessage>) => {
        handleIncomingMessage(event.data);
      };

      const sendPing = () => {
        bc?.postMessage({
          type: "presence_ping",
          senderId: identity.clientId,
          peer: {
            clientId: identity.clientId,
            name: displayNameRef.current,
            accent: identity.accent,
            joinedAt: joinedAtRef.current,
          },
        } satisfies SyncMessage);
      };

      sendPing();
      bc.postMessage({
        type: "request_state",
        senderId: identity.clientId,
        sentAt: Date.now(),
      } satisfies SyncMessage);

      pingTimer = window.setInterval(sendPing, LOCAL_PRESENCE_INTERVAL_MS);
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== roomStorageKey(roomId) || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as RoomSnapshot;
        if (parsed && typeof parsed.version === "number") {
          onRemoteSnapshotRef.current(normalizeRoomSnapshot(parsed));
        }
      } catch {
        // ignore malformed data
      }
    };
    window.addEventListener("storage", handleStorage);

    const handleBeforeUnload = () => {
      bc?.postMessage({
        type: "presence_leave",
        senderId: identity.clientId,
      } satisfies SyncMessage);
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.clearInterval(cleanupTimer);
      if (pingTimer !== null) window.clearInterval(pingTimer);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      bc?.postMessage({
        type: "presence_leave",
        senderId: identity.clientId,
      } satisfies SyncMessage);
      bc?.close();
      broadcastRef.current = null;
    };
  }, [
    handleIncomingMessage,
    identity.accent,
    identity.clientId,
    roomId,
    snapshotRef,
    supabaseKey,
    supabaseUrl,
    transport,
  ]);

  const publishSnapshot = useCallback(
    (snapshot: RoomSnapshot) => {
      saveLocalRoomSnapshot(roomId, snapshot);
      sendRaw({
        type: "state_update",
        senderId: identity.clientId,
        snapshot,
      });
    },
    [identity.clientId, roomId, sendRaw]
  );

  const publishCursor = useCallback(
    (payload: {
      square: Square | null;
      x: number;
      y: number;
      active: boolean;
    }) => {
      const now = Date.now();
      if (payload.active && now - lastCursorSentRef.current < CURSOR_THROTTLE_MS) {
        return;
      }
      lastCursorSentRef.current = now;
      sendRaw({
        type: "cursor",
        senderId: identity.clientId,
        name: displayNameRef.current,
        accent: identity.accent,
        square: payload.square,
        x: payload.x,
        y: payload.y,
        active: payload.active,
      });
    },
    [identity.accent, identity.clientId, sendRaw]
  );

  const remoteCursors = Object.values(remoteCursorsMap);

  return {
    clientId: identity.clientId,
    accent: identity.accent,
    transport,
    status,
    errorDetail,
    peers,
    remoteCursors,
    publishSnapshot,
    publishCursor,
  };
}
