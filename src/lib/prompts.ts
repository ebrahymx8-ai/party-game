import type { GamePrompt, PromptCategory } from "@/types/game";

export const PROMPT_CATEGORY_LABELS: Record<PromptCategory, string> = {
  colors: "ألوان",
  home: "أدوات منزلية",
  kitchen: "المطبخ",
  weird: "تحديات سريعة وغريبة",
  wearables: "ملابس وإكسسوارات",
};

export const GAME_PROMPTS: GamePrompt[] = [
  // ألوان (10)
  { id: "c1", text: "أول واحد يجيب شيء لونه أصفر!", category: "colors", emoji: "💛" },
  { id: "c2", text: "أول واحد يجيب شيء لونه أحمر فاقع!", category: "colors", emoji: "❤️" },
  { id: "c3", text: "أول واحد يجيب شيء لونه أخضر!", category: "colors", emoji: "💚" },
  { id: "c4", text: "أول واحد يجيب شيء لونه أزرق!", category: "colors", emoji: "💙" },
  { id: "c5", text: "أول واحد يجيب شيء لونه بنفسجي أو وردي!", category: "colors", emoji: "💜" },
  { id: "c6", text: "أول واحد يجيب شيء لونه برتقالي!", category: "colors", emoji: "🧡" },
  { id: "c7", text: "أول واحد يجيب شيء شفاف تماماً!", category: "colors", emoji: "🫧" },
  { id: "c8", text: "أول واحد يجيب شيء فيه أكثر من 3 ألوان!", category: "colors", emoji: "🌈" },
  { id: "c9", text: "أول واحد يجيب شيء ذهبي أو فضي يلمع!", category: "colors", emoji: "✨" },
  { id: "c10", text: "أول واحد يجيب شيء أبيض وأسود مع بعض!", category: "colors", emoji: "🐼" },

  // أدوات منزلية (12)
  { id: "h1", text: "أول واحد يجيب ريموت تلفزيون أو مكيف!", category: "home", emoji: "📺" },
  { id: "h2", text: "أول واحد يجيب مخدة أو وسادة!", category: "home", emoji: "🛏️" },
  { id: "h3", text: "أول واحد يجيب شاحن جوال أو سلك USB!", category: "home", emoji: "🔌" },
  { id: "h4", text: "أول واحد يجيب مفتاح (بيت أو سيارة)!", category: "home", emoji: "🔑" },
  { id: "h5", text: "أول واحد يجيب كتاب أو دفتر ورقي!", category: "home", emoji: "📚" },
  { id: "h6", text: "أول واحد يجيب قلم حبر أو رصاص!", category: "home", emoji: "✏️" },
  { id: "h7", text: "أول واحد يجيب علبة مناديل!", category: "home", emoji: "🧻" },
  { id: "h8", text: "أول واحد يجيب مشط أو فرشاة شعر!", category: "home", emoji: "🪮" },
  { id: "h9", text: "أول واحد يجيب مقص أو شريط لاصق!", category: "home", emoji: "✂️" },
  { id: "h10", text: "أول واحد يجيب سماعة أذن أو هيدفون!", category: "home", emoji: "🎧" },
  { id: "h11", text: "أول واحد يجيب زجاجة عطر أو معطر!", category: "home", emoji: "🧴" },
  { id: "h12", text: "أول واحد يجيب بطارية (ريموت أو ساعة)!", category: "home", emoji: "🔋" },

  // المطبخ (10)
  { id: "k1", text: "أول واحد يجيب ملعقة كبيرة!", category: "kitchen", emoji: "🥄" },
  { id: "k2", text: "أول واحد يجيب كوب قهوة أو شاي!", category: "kitchen", emoji: "☕" },
  { id: "k3", text: "أول واحد يجيب حبة فاكهة أو خضار!", category: "kitchen", emoji: "🍎" },
  { id: "k4", text: "أول واحد يجيب قارورة ماء!", category: "kitchen", emoji: "💧" },
  { id: "k5", text: "أول واحد يجيب أي نوع سناك أو بسكوت!", category: "kitchen", emoji: "🍪" },
  { id: "k6", text: "أول واحد يجيب علبة بهارات أو ملح!", category: "kitchen", emoji: "🧂" },
  { id: "k7", text: "أول واحد يجيب صحن أو طاسة!", category: "kitchen", emoji: "🍽️" },
  { id: "k8", text: "أول واحد يجيب مصفاة أو خفاقة مطبخ!", category: "kitchen", emoji: "🥣" },
  { id: "k9", text: "أول واحد يجيب كيس شاي أو علبة قهوة!", category: "kitchen", emoji: "🫖" },
  { id: "k10", text: "أول واحد يجيب علبة بلاستيك بغطاء!", category: "kitchen", emoji: "🥡" },

  // ملابس وإكسسوارات (10)
  { id: "w1", text: "أول واحد يجيب نظارة شمسية أو طبية!", category: "wearables", emoji: "🕶️" },
  { id: "w2", text: "أول واحد يجيب شراب (جورب) فردة واحدة!", category: "wearables", emoji: "🧦" },
  { id: "w3", text: "أول واحد يجيب كاب أو قبعة أو شماغ!", category: "wearables", emoji: "🧢" },
  { id: "w4", text: "أول واحد يجيب ساعة يد!", category: "wearables", emoji: "⌚" },
  { id: "w5", text: "أول واحد يجيب فردة حذاء أو شبشب!", category: "wearables", emoji: "👟" },
  { id: "w6", text: "أول واحد يجيب جاكيت أو هودي!", category: "wearables", emoji: "🧥" },
  { id: "w7", text: "أول واحد يجيب شنطة أو محفظة!", category: "wearables", emoji: "👜" },
  { id: "w8", text: "أول واحد يجيب حزام أو ربطة شعر!", category: "wearables", emoji: "🎀" },
  { id: "w9", text: "أول واحد يجيب منشفة صغيرة!", category: "wearables", emoji: "🧺" },
  { id: "w10", text: "أول واحد يجيب علاّقة ملابس!", category: "wearables", emoji: "👔" },

  // تحديات سريعة وغريبة (10)
  { id: "x1", text: "أول واحد يجيب عملة معدنية أو ورقة نقدية!", category: "weird", emoji: "🪙" },
  { id: "x2", text: "أول واحد يجيب شيء دائري الشكل تماماً!", category: "weird", emoji: "⭕" },
  { id: "x3", text: "أول واحد يجيب شيء مكتوب عليه باللغة العربية!", category: "weird", emoji: "📜" },
  { id: "x4", text: "أول واحد يجيب شيء عليه صورة حيوان أو كرتون!", category: "weird", emoji: "🧸" },
  { id: "x5", text: "أول واحد يجيب شيء أصغر من إصبع الإبهام!", category: "weird", emoji: "🔍" },
  { id: "x6", text: "أول واحد يجيب شيء يُصدر صوتاً لما تهزه!", category: "weird", emoji: "🔔" },
  { id: "x7", text: "أول واحد يجيب نبتة (حقيقية أو صناعية)!", category: "weird", emoji: "🪴" },
  { id: "x8", text: "أول واحد يجيب فاتورة ورقية أو إيصال شراء!", category: "weird", emoji: "🧾" },
  { id: "x9", text: "أول واحد يجيب شيء مصنوع من الخشب!", category: "weird", emoji: "🪵" },
  { id: "x10", text: "أول واحد يجيب شيء يعكس وجهك مثل المرآة!", category: "weird", emoji: "🪞" },
];

export function pickRandomUnusedPrompt(usedPromptIds: string[]): {
  prompt: GamePrompt;
  nextUsedIds: string[];
} {
  const usedSet = new Set(usedPromptIds);
  let available = GAME_PROMPTS.filter((p) => !usedSet.has(p.id));

  // If all prompts have been exhausted across many rematches, reset the pool
  if (available.length === 0) {
    available = [...GAME_PROMPTS];
    const picked = available[Math.floor(Math.random() * available.length)];
    return { prompt: picked, nextUsedIds: [picked.id] };
  }

  const picked = available[Math.floor(Math.random() * available.length)];
  return {
    prompt: picked,
    nextUsedIds: [...usedPromptIds, picked.id],
  };
}
