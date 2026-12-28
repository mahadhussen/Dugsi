import { titleOf } from "@/lib/titles";
import PrayerView from "@/components/PrayerView";
import PageHeader from "@/components/PageHeader";

export const metadata = {
  title: titleOf("/prayer"),
  description: "Bönetider för Göteborg: Fajr, Dhuhr, Asr, Maghrib och Isha, hur länge det är kvar till nästa bön, och böneutropet att lyssna på.",
};

export default function PrayerPage() {
  return (
    <>
      <PageHeader phone={false} />
      <PrayerView />
    </>
  );
}
