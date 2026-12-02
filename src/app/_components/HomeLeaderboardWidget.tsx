import Link from "next/link";
import { Crown, Trophy } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { arrangePodiumEntries } from "@/lib/leaderboard-rules";
import type { PublicLeaderboardEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const MINI_PODIUM_STYLE = {
  1: {
    ring: "ring-2 ring-amber-400 ring-offset-1 ring-offset-card",
    badge: "bg-amber-400 text-amber-950",
    bar: "h-12 border-amber-400/50 bg-amber-500/15 dark:bg-amber-400/20",
    points: "text-amber-700 dark:text-amber-300",
    avatar: "h-11 w-11",
  },
  2: {
    ring: "ring-2 ring-slate-400/75 ring-offset-1 ring-offset-card",
    badge: "bg-slate-300 text-slate-900",
    bar: "h-9 border-border bg-muted/70 dark:bg-slate-500/15",
    points: "text-foreground",
    avatar: "h-9 w-9",
  },
  3: {
    ring: "ring-2 ring-orange-400/80 ring-offset-1 ring-offset-card",
    badge: "bg-orange-400 text-orange-950",
    bar: "h-7 border-orange-500/30 bg-orange-500/10 dark:bg-orange-500/15",
    points: "text-foreground",
    avatar: "h-9 w-9",
  },
} as const;

export function HomeLeaderboardWidget({
  activeLeaders,
}: {
  activeLeaders: PublicLeaderboardEntry[];
}) {
  const topThree = activeLeaders.slice(0, 3);
  const runnersUp = activeLeaders.slice(3, 5);
  const podiumSlots = arrangePodiumEntries(topThree);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-label inline-flex items-center gap-1.5">
          <Trophy className="h-3.5 w-3.5 text-bounty" aria-hidden="true" />
          Bảng vàng
        </h2>
        <Link
          href="/leaderboard"
          prefetch={false}
          className="text-xs font-medium text-primary hover:underline"
        >
          Xem tất cả
        </Link>
      </div>

      {activeLeaders.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Chưa có học sinh nào ghi điểm. Giải bài hoặc đóng góp bài News /
          Research để xuất hiện tại đây.
        </p>
      ) : (
        <div className="space-y-3">
          {/* Mini-Podium Top 3 (#2 - #1 - #3) vừa khít cột phải 280px */}
          <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-b from-primary/[0.06] via-card to-card px-2.5 pb-2.5 pt-3.5 dark:from-primary/[0.14] dark:via-card dark:to-card">
            <div
              className={cn(
                "grid items-end gap-1.5",
                podiumSlots.length === 1
                  ? "grid-cols-1"
                  : podiumSlots.length === 2
                    ? "grid-cols-2"
                    : "grid-cols-3"
              )}
            >
              {podiumSlots.map(({ rank, entry }) => {
                const st = MINI_PODIUM_STYLE[rank];
                const shortName =
                  entry.displayName.trim().split(/\s+/).slice(-2).join(" ") ||
                  entry.displayName;
                return (
                  <Link
                    key={entry.id}
                    href={`/members/${entry.id}`}
                    prefetch={false}
                    title={`${entry.displayName} — ${entry.totalEarnedPoints} điểm · ${entry.solvedCount} lời giải đúng`}
                    className="group flex min-w-0 flex-col items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {rank === 1 && (
                      <Crown
                        className="mb-0.5 h-3.5 w-3.5 text-amber-500 dark:text-amber-300"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative">
                      <Avatar
                        className={cn(
                          "border border-border transition-transform group-hover:scale-105",
                          st.avatar,
                          st.ring
                        )}
                      >
                        <AvatarImage
                          src={entry.avatarUrl ?? undefined}
                          alt={entry.displayName}
                        />
                        <AvatarFallback className="bg-primary/12 text-xs font-bold text-primary">
                          {entry.displayName.slice(0, 1).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span
                        className={cn(
                          "absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full font-mono text-[9px] font-extrabold tabular-nums",
                          st.badge
                        )}
                      >
                        {rank}
                      </span>
                    </div>

                    <p className="mt-1.5 w-full truncate text-center text-[11px] font-semibold text-foreground group-hover:text-primary">
                      {shortName}
                    </p>

                    <div
                      className={cn(
                        "mt-1 flex w-full flex-col items-center justify-center rounded-t-md border border-b-0 px-1 text-center",
                        st.bar
                      )}
                    >
                      <span
                        className={cn(
                          "text-[11px] font-bold leading-none tabular-nums",
                          st.points
                        )}
                      >
                        {entry.totalEarnedPoints}đ
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Hạng #4 và #5 gọn gàng bên dưới */}
          {runnersUp.length > 0 && (
            <ol className="divide-y divide-border/70 rounded-lg border border-border bg-card/60 px-2.5">
              {runnersUp.map((u, idx) => (
                <li
                  key={u.id}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  <Link
                    href={`/members/${u.id}`}
                    prefetch={false}
                    className="group flex min-w-0 flex-1 items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="w-5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
                      #{idx + 4}
                    </span>
                    <Avatar className="h-6 w-6 shrink-0 border border-border">
                      <AvatarImage
                        src={u.avatarUrl ?? undefined}
                        alt={u.displayName}
                      />
                      <AvatarFallback className="bg-primary/12 text-[10px] font-semibold text-primary">
                        {u.displayName.slice(0, 1).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground group-hover:text-primary">
                        {u.displayName}
                      </p>
                      <p className="text-[10px] tabular-nums text-muted-foreground">
                        {u.solvedCount} lời giải đúng
                      </p>
                    </div>
                  </Link>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {u.totalEarnedPoints}đ
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
