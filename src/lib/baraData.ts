import type { BaraTopic } from "@/types/game";

interface CategoryPool {
  category: string;
  words: string[];
}

const BARA_POOLS: CategoryPool[] = [
  {
    category: "أكلات ومأكولات",
    words: [
      "شاورما",
      "كبسة",
      "بيتزا",
      "برجر",
      "فلافل",
      "مندي",
      "باستا",
      "سوشي",
      "كنافة",
      "سمبوسة",
    ],
  },
  {
    category: "مشروبات",
    words: [
      "قهوة سعودية",
      "شاي كرك",
      "ماتشا",
      "عصير مانجو",
      "لاتيه بارد",
      "هوت شوكليت",
      "ليمون بالنعناع",
      "سحلب",
    ],
  },
  {
    category: "أماكن",
    words: [
      "المطار",
      "المول",
      "الشاطئ",
      "السينما",
      "المستشفى",
      "المطعم",
      "المدرسة",
      "الملاهي",
      "البر",
      "الملعب",
    ],
  },
  {
    category: "حيوانات",
    words: [
      "الأسد",
      "القطة",
      "الدولفين",
      "البطريق",
      "الزرافة",
      "الصقر",
      "الجمل",
      "الباندا",
      "التمساح",
      "الحصان",
    ],
  },
  {
    category: "أجهزة وأشياء يومية",
    words: [
      "ساعة ذكية",
      "سماعة بلوتوث",
      "مكيف",
      "ثلاجة",
      "بلايستيشن",
      "مكنسة كهربائية",
      "نظارة شمسية",
      "كاميرا",
      "شاحن متنقل",
    ],
  },
  {
    category: "مهن ووظائف",
    words: [
      "طيار",
      "طبيب أسنان",
      "شيف طبخ",
      "رائد فضاء",
      "مهندس",
      "حكم مباراة",
      "مصور",
      "إطفائي",
    ],
  },
  {
    category: "رياضات وهوايات",
    words: [
      "كرة القدم",
      "البادل",
      "السباحة",
      "التزلج",
      "الملاكمة",
      "الشطرنج",
      "كرة السلة",
      "البولينج",
    ],
  },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const ALL_BARA_TOPICS: Array<{ id: string; category: string; word: string; pool: string[] }> =
  BARA_POOLS.flatMap((group, gIdx) =>
    group.words.map((word, wIdx) => ({
      id: `b_${gIdx}_${wIdx}`,
      category: group.category,
      word,
      pool: group.words,
    }))
  );

export function pickRandomBaraTopic(usedIds: string[]): {
  topic: BaraTopic;
  nextUsedIds: string[];
} {
  const used = new Set(usedIds);
  let available = ALL_BARA_TOPICS.filter((item) => !used.has(item.id));
  let resetUsed = false;

  if (available.length === 0) {
    available = [...ALL_BARA_TOPICS];
    resetUsed = true;
  }

  const chosen = available[Math.floor(Math.random() * available.length)];
  const decoys = shuffle(chosen.pool.filter((w) => w !== chosen.word)).slice(0, 5);
  const options = shuffle([chosen.word, ...decoys]);

  return {
    topic: {
      id: chosen.id,
      category: chosen.category,
      word: chosen.word,
      options,
    },
    nextUsedIds: resetUsed ? [chosen.id] : [...usedIds, chosen.id],
  };
}
