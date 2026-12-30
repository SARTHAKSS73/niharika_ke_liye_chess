import type { Metadata } from "next";
import { RoomWorkspace } from "@/components/RoomWorkspace";
import { sanitizeRoomId } from "@/lib/room";
import { normalizeSupabaseConfig } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface RoomPageProps {
  params: Promise<{ roomId: string }>;
}

export async function generateMetadata({
  params,
}: RoomPageProps): Promise<Metadata> {
  const { roomId } = await params;
  const cleanId = sanitizeRoomId(decodeURIComponent(roomId));
  return {
    title: `${cleanId} · niharika_ke_liye_chess`,
    description: `Join shared chess sandbox room "${cleanId}" to arrange pieces, draw arrows, and learn chess together in real time.`,
  };
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { roomId } = await params;
  const cleanId = sanitizeRoomId(decodeURIComponent(roomId));

  // Read public Supabase Realtime config at request time so Vercel env var
  // name variants (ANON_KEY or PUBLISHABLE_KEY) work without extra hassle.
  const supabaseConfig = normalizeSupabaseConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY
  );

  return <RoomWorkspace roomId={cleanId} supabaseConfig={supabaseConfig} />;
}
