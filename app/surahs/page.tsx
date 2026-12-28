import { titleOf } from "@/lib/titles";
import SurahIndex from "@/components/SurahIndex";

export const metadata = {
  title: titleOf("/surahs"),
  description: "Alla 114 suror med sidnummer. Sök på sura, vers, sida, juz eller ord.",
};

export default function SurahsPage() {
  return <SurahIndex />;
}
