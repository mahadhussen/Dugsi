import { titleOf } from "@/lib/titles";
import ProgressDashboard from "@/components/ProgressDashboard";

export const metadata = {
  title: titleOf("/progress"),
  description: "Minuter, verser, mål, ord att öva på och dina inspelningar.",
};

export default function ProgressPage() {
  return <ProgressDashboard />;
}
