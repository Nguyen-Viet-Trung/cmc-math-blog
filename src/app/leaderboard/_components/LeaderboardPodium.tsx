import Link from "next/link";
import { CheckCircle2, Crown, Medal, Trophy } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { arrangePodiumEntries } from "@/lib/leaderboard-rules";
import type { PublicLeaderboardEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const RANK_STYLE = {
  1: {
    ringClass:
      "ring-2 ring-amber-400 ring-offset-2 ring-offset-card dark:ring-amber-400",
    medallionClass:
      "border-amber-300 bg-amber-400 text-amber-950 shadow-sm dark:border-amber-300",
    pedestalClass:
      "border-amber-400/50 bg-gradient-to-b from-amber-500/15 via-card to-card dark:border-amber-400/40 dark:from-amber-400/20 dark:via-card/90 dark:to-card",
    trophyBoxClass:
      "border-amber-400/40 bg-amber-400/15 text-amber-700 dark:text-amber-300",
    pointsClass: "text-amber-700 dark:text-amber-300",
    pedestalMinH: "sm:min-h-[168px]",
    orderClass: "order-1 sm:order-2",
    topOffsetClass: "sm:mt-0",
    avatarSize: "h-20 w-20 sm:h-[84px] sm:w-[84px]",
  },
  2: {
    ringClass:
      "ring-2 ring-slate-400/80 ring-offset-2 ring-offset-card dark:ring-slate-300/70",
    medallionClass:
      "border-slate-200 bg-slate-300 text-slate-900 shadow-sm dark:border-slate-300",
    pedestalClass:
      "border-border bg-gradient-to-b from-muted/80 via-card to-card dark:from-slate-500/15 dark:via-card/90 dark:to-card",
    trophyBoxClass:
      "border-slate-400/35 bg-slate-400/15 text-slate-600 dark:text-slate-300",
    pointsClass: "text-foreground",
    pedestalMinH: "sm:min-h-[138px]",
    orderClass: "order-2 sm:order-1",
    topOffsetClass: "sm:mt-8",
    avatarSize: "h-16 w-16",
  },
  3: {
    ringClass:
      "ring-2 ring-orange-400/80 ring-offset-2 ring-offset-card dark:ring-orange-400/75",
    medallionClass:
      "border-orange-300 bg-orange-400 text-orange-950 shadow-sm dark:border-orange-300",
    pedestalClass:
      "border-orange-500/30 bg-gradient-to-b from-orange-500/10 via-card to-card dark:border-orange-400/30 dark:from-orange-500/15 dark:via-card/90 dark:to-card",
    trophyBoxClass:
      "border-orange-400/35 bg-orange-500/12 text-orange-700 dark:text-orange-300",
    pointsClass: "text-foreground",
    pedestalMinH: "sm:min-h-[124px]",
    orderClass: "order-3 sm:order-3",
    topOffsetClass: "sm:mt-12",
    avatarSize: "h-16 w-16",
  },
} as const;

export function LeaderboardPodium({
  topThree,
  viewerId,
  periodLabel,
}: {
  topThree: PublicLeaderboardEntry[];
  viewerId: string | null;
  periodLabel: string;
}) {
  const slots = arrangePodiumEntries(topThree);
  if (slots.length === 0) return null;

  return (
    <section
      aria-label={`Bục vinh quang Top ${slots.length} ${periodLabel}`}
      className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-primary/[0.06] via-card to-card px-4 pb-6 pt-7 dark:from-primary/[0.14] dark:via-card dark:to-card sm:px-8 sm:pb-7 sm:pt-8"
    >
      {/* Vòm ánh sáng trang trí phía trên (tự hòa hợp Light & Dark Mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[520px] -translate-x-1/2 rounded-full bg-bounty/15 blur-3xl dark:bg-primary/20"
      />

      <div
        className={cn(
          "relative mx-auto grid max-w-3xl items-end gap-4 sm:gap-5",
          slots.length === 1
            ? "max-w-xs grid-cols-1"
            : slots.length === 2
              ? "max-w-xl grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1 sm:grid-cols-3"
        )}
      >
        {slots.map(({ rank, entry }) => {
          const style = RANK_STYLE[rank];
          const isViewer = viewerId === entry.id;

          return (
            <Link
              key={entry.id}
              href={`/members/${entry.id}`}
              prefetch={false}
              className={cn(
                "group flex w-full min-w-0 flex-col items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                style.orderClass,
                style.topOffsetClass
              )}
            >
              {/* Avatar + Vương miện (#1) + Huy chương thứ hạng */}
              <div className="relative mb-3 flex w-full flex-col items-center">
                {rank === 1 && (
                  <span
                    aria-hidden="true"
                    className="mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/20 text-amber-500 dark:text-amber-300"
                  >
                    <Crown className="h-4 w-4" />
                  </span>
                )}

                <div className="relative">
                  <Avatar
                    className={cn(
                      "border border-border transition-transform duration-200 group-hover:scale-[1.03]",
                      style.avatarSize,
                      style.ringClass
                    )}
                  >
                    <AvatarImage
                      src={entry.avatarUrl ?? undefined}
                      alt={entry.displayName}
                    />
                    <AvatarFallback className="bg-primary/12 text-lg font-bold text-primary">
                      {entry.displayName.slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  <span
                    className={cn(
                      "absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[11px] font-extrabold tabular-nums",
                      style.medallionClass
                    )}
                  >
                    {rank}
                  </span>
                </div>

                <div className="mt-3 w-full max-w-[190px] text-center">
                  <p className="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                    {entry.displayName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {entry.nickname
                      ? `${entry.nickname} · ${entry.gradeLevel}`
                      : entry.gradeLevel}
                  </p>
                </div>
              </div>

              {/* Khối bục vinh quang (Stepped Pedestal) */}
              <div
                className={cn(
                  "flex w-full flex-col items-center justify-between rounded-xl border border-t-2 px-3.5 py-4 text-center transition-colors group-hover:border-primary/50",
                  style.pedestalClass,
                  style.pedestalMinH,
                  isViewer && "ring-2 ring-bounty/50"
                )}
              >
                <div className="flex flex-col items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-lg border",
                      style.trophyBoxClass
                    )}
                    aria-hidden="true"
                  >
                    {rank === 1 ? (
                      <Trophy className="h-4 w-4" />
                    ) : (
                      <Medal className="h-4 w-4" />
                    )}
                  </span>

                  <div>
                    <p
                      className={cn(
                        "font-bold tracking-tight tabular-nums",
                        rank === 1 ? "text-xl sm:text-2xl" : "text-lg sm:text-xl",
                        style.pointsClass
                      )}
                    >
                      {entry.totalEarnedPoints.toLocaleString("vi-VN")}đ
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {periodLabel}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-surface px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-success-foreground">
                    <CheckCircle2 className="h-3 w-3 text-success" aria-hidden="true" />
                    {entry.solvedCount} lời giải
                  </span>
                  {isViewer && (
                    <span className="rounded-full bg-bounty-surface px-2 py-0.5 text-[10px] font-bold text-bounty-foreground">
                      Bạn
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
