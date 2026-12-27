import type { Metadata, Viewport } from "next";
import { Amiri, Amiri_Quran, Nunito } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import UpdateChecker from "@/components/UpdateChecker";
import BottomNav from "@/components/BottomNav";
import { AuthProvider } from "@/lib/supabase/AuthProvider";
import AppServices from "@/components/AppServices";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// A round, friendly face that children and elders read easily.
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-arabic",
  display: "swap",
});

// A typeface drawn for the mushaf (SIL OFL): the basmala glyph, and the
// fallback for the Quran text while the Complex's typeface loads.
const amiriQuran = Amiri_Quran({
  subsets: ["arabic"],
  weight: "400",
  variable: "--font-amiri-quran",
  display: "swap",
});

// The King Fahd Glorious Qur'an Printing Complex's own Hafs typeface, shipped
// unmodified under its licence (free to use, copy and distribute; no changes,
// no resale), so the text reads exactly as the printed Madinah mushaf.
const hafs = localFont({
  src: "./fonts/UthmanicHafs1Ver13.ttf",
  variable: "--font-hafs",
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: "Dugsi — Recite & Learn the Quran",
  description:
    "Recite any surah and get instant, free, word-by-word feedback: live mistake detection, memorisation mode with peeking, mistake history, recordings, goals, reminders and progress that syncs across devices.",
  applicationName: "Dugsi",
  appleWebApp: { capable: true, title: "Dugsi", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#f5efe2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${nunito.variable} ${amiri.variable} ${amiriQuran.variable} ${hafs.variable}`}>
      <head>
        {/* Apply the saved theme before first paint (no flash). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{var s=JSON.parse(localStorage.getItem("dugsi:settings:v1")||"{}");if(s.theme==="dark")document.documentElement.dataset.theme="dark";}catch(e){}',
          }}
        />
        <link rel="manifest" href={`${BASE}/manifest.webmanifest`} />
        <link rel="apple-touch-icon" href={`${BASE}/icons/icon-192.png`} />
      </head>
      <body>
        <AuthProvider>
          <div className="pb-24 lg:pb-8 lg:pl-[var(--rail)]">{children}</div>
          <BottomNav />
          <UpdateChecker />
          <AppServices />
        </AuthProvider>
      </body>
    </html>
  );
}
