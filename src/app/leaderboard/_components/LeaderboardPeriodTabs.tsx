import Link from "next/link";
import { Calendar, Clock, Trophy } from "lucide-react";
import type {
  LeaderboardPeriod,
  MonthCountdownInfo,
} from "@/lib/leaderboard-rules";
import { cn } from "@/lib/utils";

function buildPeriodHref(period: LeaderboardPeriod, pageSize: number): string {
  const sp = new URLSearchParams();
  if (period === "month") sp.set("period", "month");
  if (pageSize !== 20) sp.set("pageSize", String(pageSize));
  const qs = sp.toString();
  return qs ? `/leaderboard?${qs}` : "/leaderboard";
}

export function LeaderboardPeriodTabs({
  period,
  pageSize,
  monthCountdown,
}: {
  period: LeaderboardPeriod;
  pageSize: number;
  monthCountdown: MonthCountdownInfo;
}) {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div
        role="tablist"
        aria-label="Chọn kỳ xếp hạng Bảng Vàng"
        className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 p-1"
      >
        <Link
          href={buildPeriodHref("all", pageSize)}
          role="tab"
          aria-selected={period === "all"}
          prefetch={false}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            period === "all"
              ? "bg-card text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Trophy
            className={cn(
              "h-3.5 w-3.5",
              period === "all" ? "text-bounty" : "text-muted-foreground"
            )}
            aria-hidden="true"
          />
          Toàn kỳ
        </Link>

        <Link
          href={buildPeriodHref("month", pageSize)}
          role="tab"
          aria-selected={period === "month"}
          prefetch={false}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            period === "month"
              ? "bg-card text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Calendar
            className={cn(
              "h-3.5 w-3.5",
              period === "month" ? "text-primary" : "text-muted-foreground"
            )}
            aria-hidden="true"
          />
          Tháng này
        </Link>
      </div>

      {period === "month" && (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-medium tabular-nums text-primary">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{monthCountdown.monthLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{monthCountdown.countdownText}</span>
        </div>
      )}
    </div>
  );
}
