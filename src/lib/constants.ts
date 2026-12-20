export const GAME_NAME = "لعبة التحدي";

export const MAX_PLAYERS = 4;

export const ROUND_OPTIONS = [5, 10, 15] as const;

export const DEFAULT_ROUNDS = 5;

export const COUNTDOWN_SECONDS = 3;

export const ROOM_CODE_LENGTH = 5;

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const PLAYER_COLORS = [
  "#f59e0b", // amber
  "#10b981", // emerald
  "#ec4899", // pink
  "#38bdf8", // sky
] as const;

export const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      "stun:stun.l.google.com:19302",
      "stun:stun1.l.google.com:19302",
      "stun:stun2.l.google.com:19302",
    ],
  },
];

export function getIceServers(): RTCIceServer[] {
  const custom = process.env.NEXT_PUBLIC_ICE_SERVERS;
  if (!custom) return DEFAULT_ICE_SERVERS;
  try {
    const parsed = JSON.parse(custom);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return [...DEFAULT_ICE_SERVERS, ...parsed];
    }
  } catch {
    // Fallback to default STUN servers if env JSON is malformed
  }
  return DEFAULT_ICE_SERVERS;
}
