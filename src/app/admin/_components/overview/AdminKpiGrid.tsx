"use client";

import {
  Award,
  CheckCircle2,
  FileText,
  FlaskConical,
  Medal,
  MessageSquare,
  Minus,
  Newspaper,
  TrendingDown,
  TrendingUp,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  computeMoMDelta,
  type AdminOverviewMetrics,
} from "@/lib/admin-metrics-rules";
import { cn } from "@/lib/utils";

interface KpiCardSpec {
  id: string;
  label: string;
  value: number;
  previous: number | null;
  subtext: string;
  icon: LucideIcon;
  accentClass: string;
}

export function AdminKpiGrid({ metrics }: { metrics: AdminOverviewMetrics }) {
  const cur = metrics.currentMonth;
  const prev = metrics.previousMonth;
  const totals = metrics.totalsInRange;
  const all = metrics.allTimeContent;
  const rangeLabel = `${metrics.months}T`;

  const cards: KpiCardSpec[] = [
    {
      id: "newUsers",
      label: "Người dùng mới",
      value: cur.newUsers,
      previous: prev?.newUsers ?? null,
      subtext: `Tổng ${rangeLabel}: ${totals.newUsers} tài khoản`,
      icon: UserPlus,
      accentClass: "text-primary",
    },
    {
      id: "newThreads",
      label: "Thread mới",
      value: cur.newThreads,
      previous: prev?.newThreads ?? null,
      subtext: `Tổng ${rangeLabel}: ${totals.newThreads} bài viết`,
      icon: FileText,
      accentClass: "text-primary",
    },
    {
      id: "newReplies",
      label: "Bình luận & Lời giải",
      value: cur.newReplies,
      previous: prev?.newReplies ?? null,
      subtext: `Tổng ${rangeLabel}: ${totals.newReplies} lượt`,
      icon: MessageSquare,
      accentClass: "text-primary",
    },
    {
      id: "solvedThreads",
      label: "Bài toán đã có lời giải",
      value: cur.solvedThreads,
      previous: prev?.solvedThreads ?? null,
      subtext: `Tỷ lệ giải toàn CLB: ${all.solvedRatePercent}% (${all.totalSolvedQuestions}/${all.totalQuestions})`,
      icon: CheckCircle2,
      accentClass: "text-success",
    },
    {
      id: "acceptedReplies",
      label: "Lời giải được duyệt",
      value: cur.acceptedReplies,
      previous: prev?.acceptedReplies ?? null,
      subtext: `Tổng ${rangeLabel}: ${totals.acceptedReplies} · Toàn kỳ: ${all.totalAcceptedReplies}`,
      icon: Award,
      accentClass: "text-success",
    },
    {
      id: "research",
      label: "Bài Research",
      value: cur.researchCount,
      previous: prev?.researchCount ?? null,
      subtext: `Tổng ${rangeLabel}: ${totals.researchCount} · Toàn kỳ: ${all.totalResearch}`,
      icon: FlaskConical,
      accentClass: "text-primary",
    },
    {
      id: "news",
      label: "Bài News",
      value: cur.newsCount,
      previous: prev?.newsCount ?? null,
      subtext: `Tổng ${rangeLabel}: ${totals.newsCount} · Toàn kỳ: ${all.totalNews}`,
      icon: Newspaper,
      accentClass: "text-bounty",
    },
    {
      id: "awards",
      label: "Huy hiệu & Đổi quà",
      value: cur.awardsGranted,
      previous: prev?.awardsGranted ?? null,
      subtext: `${cur.redemptionsCount} đơn đổi quà tháng này · ${totals.awardsGranted} huy hiệu (${rangeLabel})`,
      icon: Medal,
      accentClass: "text-bounty",
    },
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="section-label">
          Chỉ số {cur.fullLabel} (so với{" "}
          {prev ? prev.fullLabel.toLowerCase() : "kỳ trước"})
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const mom = computeMoMDelta(card.value, card.previous);
          return (
            <Card key={card.id} className="flex flex-col justify-between p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Icon
                    className={cn("h-3.5 w-3.5 shrink-0", card.accentClass)}
                    aria-hidden="true"
                  />
                  {card.label}
                </span>
                <span
                  title={
                    prev
                      ? `${prev.fullLabel}: ${card.previous ?? 0} → ${cur.fullLabel}: ${card.value}`
                      : undefined
                  }
                  className={cn(
                    "inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    mom.direction === "up"
                      ? "bg-success-surface text-success-foreground"
                      : mom.direction === "down"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-muted text-muted-foreground"
                  )}
                >
                  {mom.direction === "up" ? (
                    <TrendingUp className="h-2.5 w-2.5" aria-hidden="true" />
                  ) : mom.direction === "down" ? (
                    <TrendingDown className="h-2.5 w-2.5" aria-hidden="true" />
                  ) : (
                    <Minus className="h-2.5 w-2.5" aria-hidden="true" />
                  )}
                  {mom.badgeText}
                </span>
              </div>

              <div className="mt-2.5 space-y-1">
                <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                  {card.value.toLocaleString("vi-VN")}
                </p>
                <p className="truncate text-[11px] tabular-nums text-muted-foreground">
                  {card.subtext}
                </p>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
