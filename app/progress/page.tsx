import ProgressDashboard from "@/components/ProgressDashboard";
import PageHeader from "@/components/PageHeader";

export const metadata = {
  title: "Dugsi — Your progress",
  description: "Minutes recited, verses covered, streaks, goals, mistake history and your recordings.",
};

export default function ProgressPage() {
  return (
    <>
      <PageHeader title="Progress" />
      <main className="page pb-8 pt-4">
        <ProgressDashboard />
      </main>
    </>
  );
}
