import { titleOf } from "@/lib/titles";
import SettingsView from "@/components/SettingsView";

export const metadata = {
  title: titleOf("/settings"),
  description: "Språk, textstorlek, betydelse, röst, påminnelser, framsteg och konto.",
};

export default function SettingsPage() {
  return <SettingsView />;
}
