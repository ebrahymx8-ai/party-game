import type { Metadata, Viewport } from "next";
import { Cairo, Tajawal } from "next/font/google";
import { GAME_NAME } from "@/lib/constants";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["700", "800", "900"],
  variable: "--font-tajawal",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: GAME_NAME,
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: GAME_NAME,
    statusBarStyle: "black-translucent",
  },
  title: {
    default: `${GAME_NAME} | تحدي السرعة بالكاميرا`,
    template: `%s | ${GAME_NAME}`,
  },
  description: `${GAME_NAME} — منصة ألعاب جماعية سريعة عبر الكاميرا حتى 4 لاعبين: تحدي السرعة، مين أكثر، برا السالفة، وأونو!`,
  openGraph: {
    title: `${GAME_NAME} | تحدي السرعة بالكاميرا`,
    description:
      "غرفة أونلاين بالكاميرا حتى 4 لاعبين في ديشن: تحدي السرعة وألعاب الجلسة مع أصدقائك!",
    locale: "ar_SA",
    type: "website",
    siteName: GAME_NAME,
  },
  twitter: {
    card: "summary",
    title: `${GAME_NAME} | تحدي السرعة بالكاميرا`,
    description:
      "غرفة ألعاب جماعية مباشرة بالكاميرا مع أصدقائك في ديشن!",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#110c21" },
    { media: "(prefers-color-scheme: light)", color: "#faf8ff" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-theme="default"
      data-mode="dark"
      suppressHydrationWarning
      className={`${cairo.variable} ${tajawal.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_INIT_SCRIPT,
          }}
        />
      </head>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
