import Link from "next/link";
import { CheckCircle2, Sparkles } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { PublicLeaderboardEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LeaderboardRankTable({
  entries,
  startRank,
  viewerId,
  topLeaderPoints,
  pointsLabel = "Điểm tích lũy",
}: {
  entries: PublicLeaderboardEntry[];
  startRank: number;
  viewerId: string | null;
  topLeaderPoints: number;
  pointsLabel?: string;
}) {
  if (entries.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border bg-muted/40 px-4 py-2.5">
        <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:grid-cols-[52px_minmax(0,1fr)_96px_108px_132px]">
          <span>Hạng</span>
          <span>Học sinh</span>
          <span className="hidden sm:block">Khối lớp</span>
          <span className="hidden text-center sm:block">Lời giải đúng</span>
          <span className="text-right">{pointsLabel}</span>
        </div>
      </div>

      <div className="divide-y divide-border">
        {entries.map((u, idx) => {
          const rank = startRank + idx;
          const isViewer = viewerId === u.id;
          const pct =
            topLeaderPoints > 0
              ? Math.max(
                  6,
                  Math.min(100, Math.round((u.totalEarnedPoints / topLeaderPoints) * 100))
                )
              : 0;

          return (
            <Link
              key={u.id}
              href={`/members/${u.id}`}
              prefetch={false}
              className={cn(
                "group grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[52px_minmax(0,1fr)_96px_108px_132px]",
                isViewer
                  ? "bg-bounty-surface/65 hover:bg-bounty-surface"
                  : "hover:bg-muted/35"
              )}
            >
              <div className="flex items-center">
                <span
                  className={cn(
                    "inline-flex h-7 min-w-[32px] items-center justify-center rounded-md px-1.5 font-mono text-xs font-bold tabular-nums",
                    isViewer
                      ? "bg-bounty/20 text-bounty-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  #{rank}
                </span>
              </div>

              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar className="h-8 w-8 shrink-0 border border-border">
                  <AvatarImage
                    src={u.avatarUrl ?? undefined}
                    alt={u.displayName}
                  />
                  <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                    {u.displayName.slice(0, 1).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-semibold text-foreground transition-colors group-hover:text-primary">
                      {u.displayName}
                    </span>
                    {u.nickname && (
                      <span className="hidden truncate text-xs font-normal text-muted-foreground sm:inline">
                        ({u.nickname})
                      </span>
                    )}
                    {isViewer && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-bounty/20 px-1.5 py-0.5 text-[10px] font-bold text-bounty-foreground">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        Hạng của bạn
                      </span>
                    )}
                  </div>
                  {u.bio && (
                    <p className="hidden line-clamp-1 text-xs text-muted-foreground sm:block">
                      {u.bio}
                    </p>
                  )}
                  <p className="text-[11px] tabular-nums text-muted-foreground sm:hidden">
                    {u.gradeLevel} · {u.solvedCount} lời giải
                  </p>
                </div>
              </div>

              <div className="hidden text-xs text-muted-foreground sm:block">
                <span className="rounded bg-muted px-2 py-0.5 font-medium">
                  {u.gradeLevel}
                </span>
              </div>

              <div className="hidden justify-center sm:flex">
                <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {u.solvedCount}
                </span>
              </div>

              <div className="flex flex-col items-end gap-1">
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums",
                    isViewer
                      ? "border-bounty-border bg-card text-bounty-foreground"
                      : "border-primary/20 bg-primary/10 text-primary"
                  )}
                >
                  {u.totalEarnedPoints.toLocaleString("vi-VN")}đ
                </span>
                {topLeaderPoints > 0 && (
                  <div
                    aria-hidden="true"
                    className="hidden h-1 w-20 overflow-hidden rounded-full bg-muted sm:block"
                  >
                    <div
                      style={{ width: `${pct}%` }}
                      className={cn(
                        "h-full rounded-full",
                        isViewer ? "bg-bounty" : "bg-primary/70"
                      )}
                    />
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
