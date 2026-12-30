import type { Metadata } from "next";
import { RoomWorkspace } from "@/components/RoomWorkspace";
import { sanitizeRoomId } from "@/lib/room";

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
  return <RoomWorkspace roomId={cleanId} />;
}
