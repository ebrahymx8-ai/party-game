import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { GAME_NAME } from "@/lib/constants";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${GAME_NAME} | لعبة التحدي الجماعية بالكاميرا`,
  description:
    "لعبة ويب جماعية سريعة عبر الكاميرا حتى 4 لاعبين: نفّذ الأمر العشوائي وأحضر الغرض واضغط وصلت قبل الجميع!",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#090d1a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="min-h-dvh bg-[#090d1a] text-slate-100 font-sans antialiased selection:bg-amber-400 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}
