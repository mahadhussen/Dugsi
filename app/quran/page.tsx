import { titleOf } from "@/lib/titles";
import QuranReader from "@/components/QuranReader";

export const metadata = {
  title: titleOf("/quran"),
  description: "Koranen sida för sida som i den tryckta mushafen. Lyssna, eller läs själv och få varje ord kontrollerat.",
};

export default function QuranPage() {
  return <QuranReader />;
}
