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
  applicationName: GAME_NAME,
  title: {
    default: `${GAME_NAME} | لعبة السرعة الجماعية بالكاميرا`,
    template: `%s | ${GAME_NAME}`,
  },
  description: `${GAME_NAME} — لعبة ويب جماعية سريعة عبر الكاميرا حتى 4 لاعبين: اسمع الأمر، اركض جيب المطلوب، واضغط وصلت قبل الكل!`,
  openGraph: {
    title: `${GAME_NAME} | لعبة السرعة الجماعية بالكاميرا`,
    description:
      "غرفة أونلاين بالكاميرا حتى 4 لاعبين: أول واحد يجيب المطلوب ويضغط وصلت يفوز بالنقطة!",
    locale: "ar_SA",
    type: "website",
    siteName: GAME_NAME,
  },
  twitter: {
    card: "summary",
    title: `${GAME_NAME} | لعبة السرعة الجماعية بالكاميرا`,
    description:
      "اركض جيب المطلوب واضغط وصلت قبل أصدقائك عبر الكاميرا المباشرة!",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0b1120",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="min-h-dvh bg-[#0b1120] text-slate-100 font-sans antialiased selection:bg-yellow-400 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}
