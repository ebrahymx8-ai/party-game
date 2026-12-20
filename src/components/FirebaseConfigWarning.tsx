"use client";

import { AlertTriangle } from "lucide-react";
import { isFirebaseConfigured } from "@/lib/firebase";

export function FirebaseConfigWarning() {
  if (isFirebaseConfigured()) return null;

  return (
    <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] p-4 text-right text-sm text-[var(--text-primary)]">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" />
        <div className="space-y-1">
          <p className="font-bold text-[var(--accent-text)]">
            إعدادات Firebase غير مُضافة بعد
          </p>
          <p className="leading-relaxed text-[var(--text-secondary)]">
            لتشغيل الغرف والكاميرات، انسخ ملف{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs font-bold text-[var(--accent-text)]">
              .env.example
            </code>{" "}
            إلى{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs font-bold text-[var(--accent-text)]">
              .env.local
            </code>{" "}
            وأدخل مفاتيح مشروع Firebase مع تفعيل Firestore.
          </p>
        </div>
      </div>
    </div>
  );
}
