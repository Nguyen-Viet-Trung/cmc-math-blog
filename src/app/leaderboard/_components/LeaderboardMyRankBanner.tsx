import Link from "next/link";
import { ArrowUpRight, CheckCircle2, LogIn, Sparkles, Trophy } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type {
  LeaderboardPeriod,
  ViewerRankSummary,
} from "@/lib/leaderboard-rules";

export function LeaderboardMyRankBanner({
  viewerRank,
  isLoggedIn,
  period,
}: {
  viewerRank: ViewerRankSummary | null;
  isLoggedIn: boolean;
  period: LeaderboardPeriod;
}) {
  const periodText = period === "month" ? "tháng này" : "toàn kỳ";

  if (!isLoggedIn) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Trophy className="h-4 w-4 shrink-0 text-bounty" aria-hidden="true" />
          <span>
            Đăng nhập để theo dõi{" "}
            <strong className="font-semibold text-foreground">
              thứ hạng cá nhân
            </strong>{" "}
            và khoảng cách điểm cần vượt trên Bảng Vàng.
          </span>
        </div>
        <Button asChild size="sm" variant="outline" className="h-8 text-xs">
          <Link href="/login?next=/leaderboard">
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            Đăng nhập
          </Link>
        </Button>
      </div>
    );
  }

  if (!viewerRank) return null;

  if (viewerRank.rank === null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8 shrink-0 border border-border">
            <AvatarImage
              src={viewerRank.avatarUrl ?? undefined}
              alt={viewerRank.displayName}
            />
            <AvatarFallback className="text-xs font-semibold">
              {viewerRank.displayName.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold text-foreground">
              Bạn chưa ghi điểm {periodText}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Giải ngay một bài toán đang chờ lời giải để ghi tên vào top{" "}
              {viewerRank.totalRankedUsers + 1} học sinh!
            </p>
          </div>
        </div>
        <Button asChild size="sm" className="h-8 text-xs">
          <Link href="/?status=unanswered" prefetch={false}>
            Tìm bài chưa có lời giải
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-bounty-border bg-bounty-surface/65 px-4 py-3 text-xs shadow-sm">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="h-9 w-9 shrink-0 border border-bounty-border">
          <AvatarImage
            src={viewerRank.avatarUrl ?? undefined}
            alt={viewerRank.displayName}
          />
          <AvatarFallback className="bg-bounty/15 text-xs font-bold text-bounty-foreground">
            {viewerRank.displayName.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="rounded bg-bounty/20 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-bounty-foreground">
              Hạng #{viewerRank.rank} / {viewerRank.totalRankedUsers}
            </span>
            <Link
              href={`/members/${viewerRank.userId}`}
              prefetch={false}
              className="truncate font-semibold text-foreground hover:text-primary hover:underline"
            >
              {viewerRank.displayName}
            </Link>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums text-muted-foreground">
            <span className="font-semibold text-foreground">
              {viewerRank.points.toLocaleString("vi-VN")} điểm ({periodText})
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-success">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {viewerRank.solvedCount} lời giải đúng
            </span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-medium tabular-nums text-foreground">
        <Sparkles className="h-3.5 w-3.5 text-bounty" aria-hidden="true" />
        {viewerRank.rank === 1 ? (
          <span>Đang dẫn đầu Bảng Vàng {periodText}!</span>
        ) : viewerRank.pointsToNextRank !== null &&
          viewerRank.pointsToNextRank > 0 ? (
          <span>
            Còn{" "}
            <strong className="font-bold text-bounty">
              +{viewerRank.pointsToNextRank.toLocaleString("vi-VN")}đ
            </strong>{" "}
            để bắt kịp hạng #{viewerRank.rank - 1}
          </span>
        ) : (
          <span>
            Đang bằng điểm hạng #{viewerRank.rank - 1} — giải thêm 1 bài để vượt!
          </span>
        )}
      </div>
    </div>
  );
}
