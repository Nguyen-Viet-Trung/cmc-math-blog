import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  Bookmark,
  CheckCircle2,
  PenSquare,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { isFeatureEnabled } from "@/lib/feature-flags";
import type { LearningSummaryStats } from "@/lib/types";
import { cn } from "@/lib/utils";

interface MetricCardItem {
  key: string;
  label: string;
  value: number;
  helper: string;
  icon: LucideIcon;
  iconClass: string;
  href?: string;
}

export function LearningSummaryCards({
  summary,
  userId,
}: {
  summary: LearningSummaryStats;
  userId: string;
}) {
  const collaborativeEnabled = isFeatureEnabled("collaborativeSolving");
  const studyGroupsEnabled = isFeatureEnabled("studyGroups");

  const items: MetricCardItem[] = [
    {
      key: "solved",
      label: "Bài đã giải đúng",
      value: summary.totalSolvedThreads,
      helper:
        summary.acceptedSolutionsCount > summary.totalSolvedThreads
          ? `${summary.acceptedSolutionsCount} lời giải được chọn`
          : "Lời giải được công nhận",
      icon: CheckCircle2,
      iconClass: "bg-success-surface text-success",
    },
    ...(collaborativeEnabled
      ? [
          {
            key: "explanations",
            label: "Lời giải dễ hiểu",
            value: summary.helpfulExplanationsCount,
            helper: "Best Explanation & bầu chọn",
            icon: Sparkles,
            iconClass: "bg-primary/10 text-primary",
          },
        ]
      : []),
    {
      key: "threads",
      label: "Bài đã đăng",
      value: summary.threadsPostedCount,
      helper: "Câu hỏi & chia sẻ Toán",
      icon: PenSquare,
      iconClass: "bg-muted text-foreground",
      href: `/members/${encodeURIComponent(userId)}`,
    },
    {
      key: "badges",
      label: "Huy hiệu đạt được",
      value: summary.badgesCount,
      helper: "Mở khóa qua Giải đấu",
      icon: Award,
      iconClass: "bg-bounty-surface text-bounty",
      href: "/badges",
    },
    {
      key: "bookmarks",
      label: "Sổ tay đã lưu",
      value: summary.bookmarksCount,
      helper: "Bài toán ôn tập cá nhân",
      icon: Bookmark,
      iconClass: "bg-primary/10 text-primary",
      href: "/bookmarks",
    },
    ...(studyGroupsEnabled
      ? [
          {
            key: "groups",
            label: "Nhóm học tập",
            value: summary.joinedGroupsCount,
            helper: "Nhóm đang tham gia",
            icon: Users,
            iconClass: "bg-success-surface text-success",
            href: "/groups?tab=joined",
          },
        ]
      : []),
  ];

  return (
    <section aria-label="Tổng quan hoạt động học tập">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((item) => {
          const Icon = item.icon;
          const inner = (
            <Card
              className={cn(
                "flex h-full flex-col justify-between gap-3 p-4 transition-colors",
                item.href && "hover:border-primary/40 hover:bg-muted/35"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {item.label}
                </span>
                <span
                  className={cn(
                    "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                    item.iconClass
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {item.value.toLocaleString("vi-VN")}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                    {item.helper}
                  </p>
                </div>
                {item.href && (
                  <ArrowUpRight
                    className="mb-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                )}
              </div>
            </Card>
          );

          if (item.href) {
            return (
              <Link
                key={item.key}
                href={item.href}
                prefetch={false}
                className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {inner}
              </Link>
            );
          }

          return <div key={item.key}>{inner}</div>;
        })}
      </div>
    </section>
  );
}
