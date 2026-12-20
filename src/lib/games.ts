import { GAME_NAME } from "@/lib/constants";
import type { GameId, PlayableGameId } from "@/types/game";

export interface GameCatalogItem {
  id: GameId;
  name: string;
  shortTag: string;
  description: string;
  emoji: string;
  enabled: boolean;
  featured?: boolean;
  badgeText?: string;
}

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: "jibha",
    name: GAME_NAME,
    shortTag: "اللعبة الأساسية",
    description:
      "اسمع المطلوب، اركض جيبه أمام الكاميرا، واضغط جِبْتها قبل الكل مع لقطة فورية ومراجعة VAR!",
    emoji: "⚡",
    enabled: true,
    featured: true,
    badgeText: "الأكثر حماساً",
  },
  {
    id: "meen_akthar",
    name: "مين أكثر",
    shortTag: "تصويت مباشر",
    description:
      "سؤال طريف «مين أكثر واحد...؟» والكل يصوّت مباشرة على أحد اللاعبين الأربعة بالكاميرا.",
    emoji: "👀",
    enabled: true,
    badgeText: "مفعّلة",
  },
  {
    id: "bara",
    name: "برا السالفة",
    shortTag: "كشف وذكاء",
    description:
      "3 يعرفون السالفة وواحد برا السالفة! نقاش وتصويت مع فرصة إنقاذ لو كشف الموضوع الصحيح.",
    emoji: "🕵️",
    enabled: true,
    badgeText: "مفعّلة",
  },
  {
    id: "uno",
    name: "أونو - UNO",
    shortTag: "جلسة طاولة",
    description:
      "جلسة طاولة دائرية بكاميرات اللاعبين مع تكديس السحب (+2 و +4) وأوراق خاصة بهوية جِيبها!",
    emoji: "🃏",
    enabled: true,
    badgeText: "مفعّلة",
  },
  {
    id: "jackaroo",
    name: "جاكارو - Jackaroo",
    shortTag: "لوح خشبي وورق",
    description:
      "جاكارو الكلاسيكية بجلسة طاولة دائرية: فردي أو فرق (2 ضد 2)، تبديل J حتى داخل الحماية، 4 للخلف، وتقسيم الـ 7!",
    emoji: "🎲",
    enabled: true,
    badgeText: "مفعّلة",
  },
];

export function isPlayableGame(id: GameId): id is PlayableGameId {
  return (
    id === "jibha" ||
    id === "meen_akthar" ||
    id === "bara" ||
    id === "uno" ||
    id === "jackaroo"
  );
}

export function getGameMeta(id: GameId): GameCatalogItem {
  return GAME_CATALOG.find((g) => g.id === id) ?? GAME_CATALOG[0];
}
