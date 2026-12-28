import { titleOf } from "@/lib/titles";
import { Suspense } from "react";
import DuaView from "@/components/dua/DuaView";

export const metadata = {
  title: titleOf("/dua"),
  description:
    "Alla duor i Hisn al-Muslim på arabiska, med uttal, betydelse på engelska och inspelning. Duorna för stunden visas först.",
};

export default function DuaPage() {
  return (
    <Suspense>
      <DuaView />
    </Suspense>
  );
}
