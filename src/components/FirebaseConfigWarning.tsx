"use client";

import { AlertTriangle } from "lucide-react";
import { isFirebaseConfigured } from "@/lib/firebase";

export function FirebaseConfigWarning() {
  if (isFirebaseConfigured()) return null;

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-right text-sm text-amber-200">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div className="space-y-1">
          <p className="font-bold text-amber-300">
            إعدادات Firebase غير مُضافة بعد
          </p>
          <p className="text-amber-100/90 leading-relaxed">
            لتشغيل الغرف والكاميرات، انسخ ملف{" "}
            <code className="rounded bg-slate-900/70 px-1.5 py-0.5 font-mono text-xs text-amber-300">
              .env.example
            </code>{" "}
            إلى{" "}
            <code className="rounded bg-slate-900/70 px-1.5 py-0.5 font-mono text-xs text-amber-300">
              .env.local
            </code>{" "}
            وأدخل مفاتيح مشروع Firebase مع تفعيل Firestore.
          </p>
        </div>
      </div>
    </div>
  );
}
