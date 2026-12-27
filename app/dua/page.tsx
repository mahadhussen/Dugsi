import { Suspense } from "react";
import DuaView from "@/components/dua/DuaView";

export const metadata = {
  title: "Dua and adhkar, with sound | Dugsi",
  description:
    "Every supplication in Hisn al-Muslim in Arabic, with transliteration, English and a recording. The right ones for the time of day come first.",
};

export default function DuaPage() {
  return (
    <Suspense>
      <DuaView />
    </Suspense>
  );
}
