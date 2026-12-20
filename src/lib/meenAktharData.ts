import type { MeenAktharQuestion } from "@/types/game";

export const MEEN_AKTHAR_QUESTIONS: MeenAktharQuestion[] = [
  { id: "m1", text: "مين أكثر واحد يتأخر على المواعيد دايماً؟", emoji: "⏰" },
  { id: "m2", text: "مين أكثر واحد ينسى وين حط جواله؟", emoji: "📱" },
  { id: "m3", text: "مين أكثر واحد يضحك في المواقف الجدية؟", emoji: "😂" },
  { id: "m4", text: "مين أكثر واحد ما يقدر يكتم سر؟", emoji: "🤫" },
  { id: "m5", text: "مين أكثر واحد يطلب أكل آخر الليل؟", emoji: "🍔" },
  { id: "m6", text: "مين أكثر واحد يتعصب لما يخسر في اللعب؟", emoji: "🔥" },
  { id: "m7", text: "مين أكثر واحد ينام في أي مكان وأي وقت؟", emoji: "😴" },
  { id: "m8", text: "مين أكثر واحد يشتري أشياء ما يحتاجها؟", emoji: "🛍️" },
  { id: "m9", text: "مين أكثر واحد يسحب على الرسائل ولا يرد بسرعة؟", emoji: "👻" },
  { id: "m10", text: "مين أكثر واحد يصور الأكل قبل ما ياكل؟", emoji: "📸" },
  { id: "m11", text: "مين أكثر واحد يقول «جاي بالطريق» وهو لسه بالبيت؟", emoji: "🚗" },
  { id: "m12", text: "مين أكثر واحد يحب القهوة بجنون؟", emoji: "☕" },
  { id: "m13", text: "مين أكثر واحد يضيع الطريق حتى مع الخرائط؟", emoji: "🗺️" },
  { id: "m14", text: "مين أكثر واحد يعطي نصائح وهو ما يطبقها؟", emoji: "🧠" },
  { id: "m15", text: "مين أكثر واحد يطول وهو يختار فيلم للسهرة؟", emoji: "🎬" },
  { id: "m16", text: "مين أكثر واحد يسوي نفسه فاهم كل شيء؟", emoji: "🧐" },
  { id: "m17", text: "مين أكثر واحد ممكن يصير مشهور فجأة؟", emoji: "🌟" },
  { id: "m18", text: "مين أكثر واحد ينسى شاحن جواله وبطاريته 2%؟", emoji: "🪫" },
  { id: "m19", text: "مين أكثر واحد يغني بصوت عالي وهو يسوق؟", emoji: "🎤" },
  { id: "m20", text: "مين أكثر واحد يحب السفر والمغامرات؟", emoji: "✈️" },
  { id: "m21", text: "مين أكثر واحد يتوتر قبل أي شي بسيط؟", emoji: "😬" },
  { id: "m22", text: "مين أكثر واحد دمه خفيف ويغيّر جو الجلسة؟", emoji: "🎭" },
  { id: "m23", text: "مين أكثر واحد يبكي على المسلسلات والأفلام؟", emoji: "🥹" },
  { id: "m24", text: "مين أكثر واحد يسوي دايت كل يوم أحد ويبطّل الإثنين؟", emoji: "🥗" },
  { id: "m25", text: "مين أكثر واحد يكرر نفس السالفة 5 مرات؟", emoji: "🔁" },
  { id: "m26", text: "مين أكثر واحد لو دخل محل دقيقتين يجلس ساعة؟", emoji: "🛒" },
  { id: "m27", text: "مين أكثر واحد يعتمد عليه الكل وقت الأزمات؟", emoji: "🦸" },
  { id: "m28", text: "مين أكثر واحد يحب الأكل الحار جداً؟", emoji: "🌶️" },
  { id: "m29", text: "مين أكثر واحد يصحى متأخر في الإجازات؟", emoji: "🛏️" },
  { id: "m30", text: "مين أكثر واحد يفتح 20 تاب ولا يقفلها؟", emoji: "💻" },
  { id: "m31", text: "مين أكثر واحد يحب النكت السامجة ويضحك عليها؟", emoji: "🤣" },
  { id: "m32", text: "مين أكثر واحد ممكن ينسى اسم شخص قابله قبل دقيقتين؟", emoji: "🤔" },
  { id: "m33", text: "مين أكثر واحد يهتم بتفاصيل شكله قبل التصوير؟", emoji: "✨" },
  { id: "m34", text: "مين أكثر واحد مستحيل يرفض عزيمة؟", emoji: "🍽️" },
  { id: "m35", text: "مين أكثر واحد يفوز بأغلب التحديات السريعة؟", emoji: "🏆" },
  { id: "m36", text: "مين أكثر واحد يأجل شغله لآخر لحظة؟", emoji: "⏳" },
];

export function pickRandomMeenAktharQuestion(usedIds: string[]): {
  question: MeenAktharQuestion;
  nextUsedIds: string[];
} {
  const used = new Set(usedIds);
  let pool = MEEN_AKTHAR_QUESTIONS.filter((q) => !used.has(q.id));
  if (pool.length === 0) {
    pool = [...MEEN_AKTHAR_QUESTIONS];
    const picked = pool[Math.floor(Math.random() * pool.length)];
    return { question: picked, nextUsedIds: [picked.id] };
  }
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return { question: picked, nextUsedIds: [...usedIds, picked.id] };
}
