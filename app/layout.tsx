import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import UpdateChecker from "@/components/UpdateChecker";
import BottomNav from "@/components/BottomNav";
import { AuthProvider } from "@/lib/supabase/AuthProvider";
import AppServices from "@/components/AppServices";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Google Fonts' own files, kept here so that a build never has to reach Google
// (SIL OFL, licences beside them). One file per script, as Google serves them:
// the browser fetches only the ones a page needs. next/font reads each call at
// build time, so the ranges must be written out. How the parts are put together
// again is in globals.css.

// A round, friendly face that children and elders read easily.
const nunito = localFont({
  src: [{ path: "./fonts/nunito-latin.woff2", weight: "600 800" }],
  variable: "--font-nunito",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+00??, U+0131, U+0152-0153, U+02bb-02bc, U+02c6, U+02da, U+02dc, U+0304, U+0308, U+0329, U+2000-206f, U+20ac, U+2122, U+2191, U+2193, U+2212, U+2215, U+feff, U+fffd" }],
});

// ā ī ū ḥ ṣ ṭ ḍ ʿ ʾ in the transliterations.
const nunitoExt = localFont({
  src: [{ path: "./fonts/nunito-latin-ext.woff2", weight: "600 800" }],
  variable: "--font-nunito-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02ba, U+02bd-02c5, U+02c7-02cc, U+02ce-02d7, U+02dd-02ff, U+1d00-1dbf, U+1e00-1e9f, U+1ef2-1eff, U+2020, U+20a0-20ab, U+20ad-20c4, U+2113, U+2c60-2c7f, U+a720-a7ff" }],
});

const amiri = localFont({
  src: [
    { path: "./fonts/amiri-400-arabic.woff2", weight: "400" },
    { path: "./fonts/amiri-700-arabic.woff2", weight: "700" },
  ],
  variable: "--font-amiri",
  display: "swap",
  preload: true,
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+06??, U+0750-077f, U+0870-0891, U+0897-08e1, U+08e3-08ff, U+200c-200e, U+2010-2011, U+204f, U+2e41, U+fb50-fdff, U+fe70-fe74, U+fe76-fefc, U+102e0-102fb, U+10e60-10e7e, U+10ec2-10ec7, U+10ec9-10eee, U+10ef?, U+1ee00-1ee03, U+1ee05-1ee1f, U+1ee21-1ee22, U+1ee24, U+1ee27, U+1ee29-1ee32, U+1ee34-1ee37, U+1ee39, U+1ee3b, U+1ee42, U+1ee47, U+1ee49, U+1ee4b, U+1ee4d-1ee4f, U+1ee51-1ee52, U+1ee54, U+1ee57, U+1ee59, U+1ee5b, U+1ee5d, U+1ee5f, U+1ee61-1ee62, U+1ee64, U+1ee67-1ee6a, U+1ee6c-1ee72, U+1ee74-1ee77, U+1ee79-1ee7c, U+1ee7e, U+1ee80-1ee89, U+1ee8b-1ee9b, U+1eea1-1eea3, U+1eea5-1eea9, U+1eeab-1eebb, U+1eef0-1eef1" }],
});

const amiriLatin = localFont({
  src: [
    { path: "./fonts/amiri-400-latin.woff2", weight: "400" },
    { path: "./fonts/amiri-700-latin.woff2", weight: "700" },
  ],
  variable: "--font-amiri-latin",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+00??, U+0131, U+0152-0153, U+02bb-02bc, U+02c6, U+02da, U+02dc, U+0304, U+0308, U+0329, U+2000-206f, U+20ac, U+2122, U+2191, U+2193, U+2212, U+2215, U+feff, U+fffd" }],
});

const amiriExt = localFont({
  src: [
    { path: "./fonts/amiri-400-latin-ext.woff2", weight: "400" },
    { path: "./fonts/amiri-700-latin-ext.woff2", weight: "700" },
  ],
  variable: "--font-amiri-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02ba, U+02bd-02c5, U+02c7-02cc, U+02ce-02d7, U+02dd-02ff, U+1d00-1dbf, U+1e00-1e9f, U+1ef2-1eff, U+2020, U+20a0-20ab, U+20ad-20c4, U+2113, U+2c60-2c7f, U+a720-a7ff" }],
});

// A typeface drawn for the mushaf (SIL OFL): the basmala glyph, and the
// fallback for the Quran text while the Complex's typeface loads.
const amiriQuran = localFont({
  src: [{ path: "./fonts/amiri-quran-arabic.woff2", weight: "400" }],
  variable: "--font-amiri-quran",
  display: "swap",
  preload: true,
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+06??, U+0750-077f, U+0870-0891, U+0897-08e1, U+08e3-08ff, U+200c-200e, U+2010-2011, U+204f, U+2e41, U+fb50-fdff, U+fe70-fe74, U+fe76-fefc, U+102e0-102fb, U+10e60-10e7e, U+10ec2-10ec7, U+10ec9-10eee, U+10ef?, U+1ee00-1ee03, U+1ee05-1ee1f, U+1ee21-1ee22, U+1ee24, U+1ee27, U+1ee29-1ee32, U+1ee34-1ee37, U+1ee39, U+1ee3b, U+1ee42, U+1ee47, U+1ee49, U+1ee4b, U+1ee4d-1ee4f, U+1ee51-1ee52, U+1ee54, U+1ee57, U+1ee59, U+1ee5b, U+1ee5d, U+1ee5f, U+1ee61-1ee62, U+1ee64, U+1ee67-1ee6a, U+1ee6c-1ee72, U+1ee74-1ee77, U+1ee79-1ee7c, U+1ee7e, U+1ee80-1ee89, U+1ee8b-1ee9b, U+1eea1-1eea3, U+1eea5-1eea9, U+1eeab-1eebb, U+1eef0-1eef1" }],
});

const amiriQuranLatin = localFont({
  src: [{ path: "./fonts/amiri-quran-latin.woff2", weight: "400" }],
  variable: "--font-amiri-quran-latin",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+00??, U+0131, U+0152-0153, U+02bb-02bc, U+02c6, U+02da, U+02dc, U+0304, U+0308, U+0329, U+2000-206f, U+20ac, U+2122, U+2191, U+2193, U+2212, U+2215, U+feff, U+fffd" }],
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

const FONTS = [nunito, nunitoExt, amiri, amiriLatin, amiriExt, amiriQuran, amiriQuranLatin, hafs].map((f) => f.variable).join(" ");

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
    <html lang="en" className={FONTS}>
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
