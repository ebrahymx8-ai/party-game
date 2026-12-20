import type { Metadata } from "next";
import { GameRoomClient } from "@/components/room/GameRoomClient";
import { normalizeRoomCode } from "@/lib/roomService";

interface RoomPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({
  params,
}: RoomPageProps): Promise<Metadata> {
  const { code } = await params;
  const normalized = normalizeRoomCode(code);
  return {
    title: normalized ? `غرفة ${normalized}` : "غرفة اللعب",
  };
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { code } = await params;
  return <GameRoomClient rawCode={code} />;
}
