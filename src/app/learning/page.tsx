import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FEATURE_FLAGS, isFeatureEnabled } from "@/lib/feature-flags";
import { getCurrentUserId } from "@/lib/forum-service";
import { getPersonalLearningDashboard } from "@/lib/learning-service";
import { LearningActiveCollections } from "./_components/LearningActiveCollections";
import {
  LearningDisabledState,
  LearningGuestState,
} from "./_components/LearningFallbackStates";
import { LearningNextSteps } from "./_components/LearningNextSteps";
import { LearningSummaryCards } from "./_components/LearningSummaryCards";
import { LearningTopicProgress } from "./_components/LearningTopicProgress";

export const metadata: Metadata = {
  title: "Lộ trình học tập",
  description:
    "Theo dõi mức độ hoạt động theo chuyên mục Toán, tiến độ chuyên đề và gợi ý bài toán tiếp theo dành riêng cho bạn tại CMC.",
};

export default async function LearningDashboardPage() {
  if (
    !FEATURE_FLAGS.learningDashboard ||
    !isFeatureEnabled("learningDashboard")
  ) {
    return <LearningDisabledState />;
  }

  const userId = await getCurrentUserId();

  if (!userId) {
    return <LearningGuestState />;
  }

  const dashboard = await getPersonalLearningDashboard(userId);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <h1 className="heading-1">Lộ trình học tập</h1>
          <p className="text-sm text-muted-foreground">
            {dashboard.displayName
              ? `Tổng quan hoạt động học tập và gợi ý luyện Toán dành riêng cho ${dashboard.displayName}.`
              : "Tổng quan hoạt động học tập và gợi ý luyện Toán dành riêng cho bạn."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-bounty-border bg-bounty-surface px-3 py-1.5 text-xs font-semibold tabular-nums text-bounty-foreground">
            <Trophy className="h-3.5 w-3.5 text-bounty" aria-hidden="true" />
            <span>
              {dashboard.summary.totalEarnedPoints.toLocaleString("vi-VN")} điểm
              tích lũy
            </span>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/collections" prefetch={false}>
              Khám phá Chuyên đề
            </Link>
          </Button>
        </div>
      </header>

      <LearningSummaryCards summary={dashboard.summary} userId={userId} />

      <LearningTopicProgress topicProgress={dashboard.topicProgress} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <LearningNextSteps nextSteps={dashboard.nextSteps} />
        <LearningActiveCollections
          activeCollections={dashboard.activeCollections}
        />
      </div>
    </div>
  );
}
