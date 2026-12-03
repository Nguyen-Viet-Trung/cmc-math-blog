"use client";

import { Card } from "@/components/ui/card";
import type { AdminOverviewMetrics } from "@/lib/admin-metrics-rules";
import {
  ADMIN_STICKY_LEFT_TD,
  ADMIN_STICKY_LEFT_TH,
  AdminTableShell,
} from "../AdminTableShell";

export function AdminMonthlyTable({
  metrics,
}: {
  metrics: AdminOverviewMetrics;
}) {
  const { allTimeContent, series, totalsInRange } = metrics;
  const totalThreadsAll =
    allTimeContent.totalQuestions +
    allTimeContent.totalChallenges +
    allTimeContent.totalResearch +
    allTimeContent.totalNews;

  const contentSegments = [
    {
      label: "Hỏi bài",
      count: allTimeContent.totalQuestions,
      barClass: "bg-primary",
      dotClass: "bg-primary",
    },
    {
      label: "Thử thách",
      count: allTimeContent.totalChallenges,
      barClass: "bg-bounty",
      dotClass: "bg-bounty",
    },
    {
      label: "Research",
      count: allTimeContent.totalResearch,
      barClass: "bg-success",
      dotClass: "bg-success",
    },
    {
      label: "News",
      count: allTimeContent.totalNews,
      barClass: "bg-muted-foreground/70",
      dotClass: "bg-muted-foreground/70",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Tỷ trọng nội dung toàn diễn đàn */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Cơ cấu nội dung học thuật (toàn kỳ)
          </h3>
          <span className="text-xs tabular-nums text-muted-foreground">
            Tổng {totalThreadsAll.toLocaleString("vi-VN")} bài viết · Tỷ lệ câu
            hỏi đã giải:{" "}
            <strong className="text-success">
              {allTimeContent.solvedRatePercent}%
            </strong>
          </span>
        </div>

        <div
          role="img"
          aria-label="Thanh tỷ trọng các loại bài viết"
          className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
        >
          {totalThreadsAll > 0 &&
            contentSegments.map((seg) => {
              if (seg.count <= 0) return null;
              const pct = (seg.count / totalThreadsAll) * 100;
              return (
                <div
                  key={seg.label}
                  style={{ width: `${pct}%` }}
                  title={`${seg.label}: ${seg.count} (${Math.round(pct)}%)`}
                  className={seg.barClass}
                />
              );
            })}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs tabular-nums">
          {contentSegments.map((seg) => {
            const pct =
              totalThreadsAll > 0
                ? Math.round((seg.count / totalThreadsAll) * 100)
                : 0;
            return (
              <span key={seg.label} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-sm ${seg.dotClass}`}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">{seg.label}:</span>
                <strong className="font-semibold text-foreground">
                  {seg.count}
                </strong>
                <span className="text-[11px] text-muted-foreground">
                  ({pct}%)
                </span>
              </span>
            );
          })}
        </div>
      </Card>

      {/* Bảng đối chiếu chi tiết theo từng tháng */}
      <AdminTableShell
        header={
          <div className="px-4 py-3">
            <h3 className="text-sm font-semibold text-foreground">
              Chi tiết chỉ số theo từng tháng ({metrics.months} tháng gần nhất)
            </h3>
          </div>
        }
      >
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="border-b border-border bg-muted/60 text-[11px] font-semibold text-muted-foreground">
            <tr>
              <th className={ADMIN_STICKY_LEFT_TH}>Tháng</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                HS mới
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                Thread
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                Bình luận
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                Đã giải
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                Duyệt LG
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                Research
              </th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">News</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">
                Huy hiệu
              </th>
              <th className="whitespace-nowrap px-3.5 py-2.5 text-right">
                Đổi quà
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[...series].reverse().map((row, idx) => (
              <tr
                key={row.monthKey}
                className={
                  idx === 0
                    ? "group bg-primary/5 font-medium"
                    : "group hover:bg-muted/30"
                }
              >
                <td
                  className={`${ADMIN_STICKY_LEFT_TD} font-medium text-foreground ${
                    idx === 0 ? "border-l-2 border-l-primary" : ""
                  }`}
                >
                  {row.fullLabel}
                  {idx === 0 && (
                    <span className="ml-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      Hiện tại
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right text-foreground">
                  {row.newUsers}
                </td>
                <td className="px-3 py-2.5 text-right text-foreground">
                  {row.newThreads}
                </td>
                <td className="px-3 py-2.5 text-right text-foreground">
                  {row.newReplies}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-success">
                  {row.solvedThreads}
                </td>
                <td className="px-3 py-2.5 text-right text-success">
                  {row.acceptedReplies}
                </td>
                <td className="px-3 py-2.5 text-right text-primary">
                  {row.researchCount}
                </td>
                <td className="px-3 py-2.5 text-right text-bounty">
                  {row.newsCount}
                </td>
                <td className="px-3 py-2.5 text-right text-bounty">
                  {row.awardsGranted}
                </td>
                <td className="px-3.5 py-2.5 text-right text-muted-foreground">
                  {row.redemptionsCount}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-border bg-muted/60 font-semibold text-foreground">
            <tr>
              <td className={ADMIN_STICKY_LEFT_TH}>
                Tổng {metrics.months} tháng
              </td>
              <td className="px-3 py-2.5 text-right">
                {totalsInRange.newUsers}
              </td>
              <td className="px-3 py-2.5 text-right">
                {totalsInRange.newThreads}
              </td>
              <td className="px-3 py-2.5 text-right">
                {totalsInRange.newReplies}
              </td>
              <td className="px-3 py-2.5 text-right text-success">
                {totalsInRange.solvedThreads}
              </td>
              <td className="px-3 py-2.5 text-right text-success">
                {totalsInRange.acceptedReplies}
              </td>
              <td className="px-3 py-2.5 text-right text-primary">
                {totalsInRange.researchCount}
              </td>
              <td className="px-3 py-2.5 text-right text-bounty">
                {totalsInRange.newsCount}
              </td>
              <td className="px-3 py-2.5 text-right text-bounty">
                {totalsInRange.awardsGranted}
              </td>
              <td className="px-3.5 py-2.5 text-right">
                {totalsInRange.redemptionsCount}
              </td>
            </tr>
          </tfoot>
        </table>
      </AdminTableShell>
    </div>
  );
}
