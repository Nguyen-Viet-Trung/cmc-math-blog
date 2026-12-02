import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { UrlPaginationBar } from "@/components/UrlPaginationBar";
import {
  getCurrentUserId,
  getLeaderboard,
  getLeaderboardPaginated,
} from "@/lib/forum-service";
import {
  getMonthCountdownVN,
  normalizeLeaderboardPeriod,
} from "@/lib/leaderboard-rules";
import {
  getMonthlyLeaderboardPaginated,
  getViewerLeaderboardRank,
} from "@/lib/leaderboard-service";
import { normalizePagination } from "@/lib/pagination";
import { LeaderboardMyRankBanner } from "./_components/LeaderboardMyRankBanner";
import { LeaderboardPeriodTabs } from "./_components/LeaderboardPeriodTabs";
import { LeaderboardPodium } from "./_components/LeaderboardPodium";
import { LeaderboardRankTable } from "./_components/LeaderboardRankTable";

export const metadata: Metadata = {
  title: "Bảng Vàng Cao Thủ Giải Toán",
  description:
    "Xếp hạng học sinh theo tổng điểm cống hiến và số lời giải đúng (toàn kỳ và theo tháng) tại CMC — CMA MATHS CLUB.",
};

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string;
    page?: string;
    pageSize?: string;
  }>;
}) {
  const [params, viewerId] = await Promise.all([
    searchParams,
    getCurrentUserId(),
  ]);
  const period = normalizeLeaderboardPeriod(params.period);
  const { page, pageSize } = normalizePagination(
    params.page,
    params.pageSize,
    20,
    50
  );

  const [paginated, viewerRank, topOnePoints] = await Promise.all([
    period === "month"
      ? getMonthlyLeaderboardPaginated(page, pageSize)
      : getLeaderboardPaginated(page, pageSize),
    viewerId ? getViewerLeaderboardRank(viewerId, period) : Promise.resolve(null),
    page > 1
      ? period === "month"
        ? getMonthlyLeaderboardPaginated(1, 1).then(
            (res) => res.items[0]?.totalEarnedPoints ?? 0
          )
        : getLeaderboard(1).then((items) => items[0]?.totalEarnedPoints ?? 0)
      : Promise.resolve(0),
  ]);

  const rankedLeaders = paginated.items;
  const isFirstPage = paginated.page === 1;
  const podiumEntries = isFirstPage ? rankedLeaders.slice(0, 3) : [];
  const tableEntries = isFirstPage ? rankedLeaders.slice(3) : rankedLeaders;
  const tableStartRank = isFirstPage
    ? 4
    : (paginated.page - 1) * paginated.pageSize + 1;

  const topLeaderPoints = isFirstPage
    ? (rankedLeaders[0]?.totalEarnedPoints ?? 0)
    : topOnePoints || (rankedLeaders[0]?.totalEarnedPoints ?? 0);

  const monthCountdown = getMonthCountdownVN();
  const periodLabel =
    period === "month" ? monthCountdown.monthLabel : "Tổng điểm tích lũy";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-4 border-b border-border pb-5 text-center">
        <div className="space-y-1.5">
          <h1 className="heading-1 inline-flex items-center justify-center gap-2">
            <Trophy className="h-6 w-6 text-bounty" aria-hidden="true" />
            Bảng Vàng Cao Thủ Giải Toán
          </h1>
          <p className="mx-auto max-w-xl text-sm text-muted-foreground">
            Xếp hạng dựa trên tổng điểm cống hiến và số lời giải đúng (không
            giảm thứ hạng khi đổi quà).
          </p>
        </div>

        <LeaderboardPeriodTabs
          period={period}
          pageSize={pageSize}
          monthCountdown={monthCountdown}
        />
      </header>

      {rankedLeaders.length === 0 ? (
        <div className="space-y-4">
          <LeaderboardMyRankBanner
            viewerRank={viewerRank}
            isLoggedIn={Boolean(viewerId)}
            period={period}
          />
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Trophy aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>
                {period === "month"
                  ? `Chưa có học sinh nào ghi điểm trong ${monthCountdown.monthLabel}`
                  : "Chưa có học sinh nào ghi điểm trên Bảng Vàng"}
              </EmptyTitle>
              <EmptyDescription>
                Khi lời giải của bạn được chọn làm lời giải đúng hoặc nhận
                thưởng giải đấu, thứ hạng sẽ tự động xuất hiện tại đây.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild size="sm">
                <Link href="/?status=unanswered" prefetch={false}>
                  Xem các bài toán đang chờ lời giải
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <div className="space-y-5">
          {podiumEntries.length > 0 && (
            <LeaderboardPodium
              topThree={podiumEntries}
              viewerId={viewerId}
              periodLabel={periodLabel}
            />
          )}

          <LeaderboardMyRankBanner
            viewerRank={viewerRank}
            isLoggedIn={Boolean(viewerId)}
            period={period}
          />

          <LeaderboardRankTable
            entries={tableEntries}
            startRank={tableStartRank}
            viewerId={viewerId}
            topLeaderPoints={topLeaderPoints}
            pointsLabel={period === "month" ? "Điểm tháng" : "Điểm tích lũy"}
          />

          <UrlPaginationBar
            ariaLabel="Phân trang Bảng vàng"
            basePath="/leaderboard"
            page={paginated.page}
            totalPages={paginated.totalPages}
            totalCount={paginated.totalCount}
            pageSize={paginated.pageSize}
            defaultPageSize={20}
            pageSizeOptions={[10, 20, 30, 50]}
            queryParams={{
              period: period === "month" ? "month" : undefined,
            }}
            itemLabel="học sinh"
          />
        </div>
      )}
    </div>
  );
}
